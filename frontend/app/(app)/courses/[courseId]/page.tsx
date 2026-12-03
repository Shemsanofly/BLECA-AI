"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { api, post } from "@/lib/api";
import { useT } from "@/lib/i18n";
import type { Certificate, CourseDetail } from "@/lib/types";
import { ArrowLeftIcon, CheckIcon, ChevronDownIcon, ClipboardIcon, TrophyIcon } from "@/components/icons";
import { CourseCover } from "@/components/course-cover";
import { Markdown } from "@/components/markdown-lazy";
import { Confetti, usePrefersReducedMotion } from "@/components/celebrate";
import { Alert, Badge, Button, ButtonLink, Card, EmptyState, ErrorText, PageSkeleton, ProgressRing } from "@/components/ui";

export default function CourseDetailPage() {
  const { t } = useT();
  const params = useParams<{ courseId: string }>();
  const [course, setCourse] = useState<CourseDetail | null>(null);
  const [error, setError] = useState("");
  const [busyLesson, setBusyLesson] = useState<string | null>(null);
  const [certCode, setCertCode] = useState<string | null>(null);
  const [justCompleted, setJustCompleted] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [celebrate, setCelebrate] = useState(0);
  // Which modules are expanded. Set once on first load (the module holding the next
  // lesson), then only the learner closes them; advancing opens the next lesson's module.
  const [openModules, setOpenModules] = useState<Set<string> | null>(null);
  const reducedMotion = usePrefersReducedMotion();

  const load = useCallback(async () => {
    try {
      setError("");
      setCourse(await api<CourseDetail>(`/courses/${encodeURIComponent(params.courseId)}`));
    } catch (e: any) {
      setError(e.message || t("courseLoadError"));
    }
  }, [params.courseId, t]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (!course || openModules) return;
    const next = course.modules.find((m) => m.lessons.some((l) => !l.completed_at));
    setOpenModules(new Set([(next || course.modules[0])?.id].filter(Boolean) as string[]));
  }, [course, openModules]);
  const setModuleOpen = (id: string, open: boolean) => setOpenModules((cur) => {
    const set = new Set(cur || []);
    if (open) set.add(id); else set.delete(id);
    return set;
  });
  const completed = course?.enrollment_status === "completed";
  useEffect(() => {
    if (!completed) return;
    api<Certificate[]>("/learner/certificates")
      .then((list) => setCertCode(list.find((c) => c.course_id === params.courseId)?.code || null)).catch(() => {});
  }, [completed, params.courseId]);

  /** Bring the next lesson into view and move keyboard focus to its title. */
  const goToLesson = useCallback((lessonId: string) => {
    const article = document.getElementById(`lesson-${lessonId}`);
    if (!article) return;
    article.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start" });
    article.querySelector<HTMLElement>("h3")?.focus({ preventScroll: true });
  }, [reducedMotion]);

  // Optimistic: the lesson shows as complete at once, and goes back if saving fails.
  async function markComplete(lessonId: string) {
    if (!course || busyLesson) return;
    const before = course;
    const now = new Date().toISOString();
    const updated: CourseDetail = {
      ...course,
      modules: course.modules.map((m) => ({ ...m, lessons: m.lessons.map((l) => (l.id === lessonId ? { ...l, completed_at: now } : l)) })),
    };
    const next = updated.modules.flatMap((m) => m.lessons).find((l) => !l.completed_at);
    const nextModule = next && updated.modules.find((m) => m.lessons.some((l) => l.id === next.id));
    if (nextModule) setModuleOpen(nextModule.id, true);
    setCourse(updated); setJustCompleted(lessonId); setBusyLesson(lessonId); setError("");
    setAnnouncement(next ? t("lessonDoneNext").replace("{title}", next.title) : t("allLessonsDoneTitle"));
    if (next) setTimeout(() => goToLesson(next.id), reducedMotion ? 0 : 450); // let the check mark land first
    else setCelebrate((n) => n + 1);
    try {
      await post(`/courses/${encodeURIComponent(params.courseId)}/lessons/${encodeURIComponent(lessonId)}/complete`);
      await load();
    } catch (e: any) {
      setCourse(before); setJustCompleted(null); setAnnouncement(""); setCelebrate(0);
      setError(e.message || t("progressSaveError"));
    } finally {
      setBusyLesson(null);
    }
  }

  const back = (
    <Link href="/courses" className="inline-flex items-center gap-1 text-sm font-medium text-slate-600 hover:text-brand-700">
      <ArrowLeftIcon size={16} />{t("backToCourses")}
    </Link>
  );

  if (error && !course) return <>{back}<ErrorText msg={error} /></>;
  if (!course) return <PageSkeleton rows={4} />;

  const allLessons = course.modules.flatMap((m) => m.lessons);
  const lessonCount = allLessons.length;
  const completedCount = allLessons.filter((l) => !!l.completed_at).length;
  const nextLesson = allLessons.find((l) => !l.completed_at);
  const courseDone = course.enrollment_status === "completed";
  const allLessonsDone = lessonCount > 0 && completedCount === lessonCount;

  return (
    <div className="space-y-5">
      {celebrate > 0 && <Confetti burstKey={celebrate} />}
      <p className="sr-only" role="status" aria-live="polite">{announcement}</p>
      {back}
      <header className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-card">
        <CourseCover title={course.title} className="h-24 sm:h-28" />
        <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:p-6">
          <div className="min-w-0 flex-1">
            <div className="mb-2 flex flex-wrap gap-2">
              {course.level && <Badge dot={false} className="capitalize">{course.level}</Badge>}
              {courseDone && <Badge tone="sun"><TrophyIcon size={12} />{t("courseCompleted")}</Badge>}
            </div>
            <h1 className="font-display text-[28px] font-medium leading-tight text-slate-900 text-balance sm:text-[32px]">{course.title}</h1>
            {course.description && <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-slate-600">{course.description}</p>}
            {certCode && <ButtonLink href={`/certificates/${encodeURIComponent(certCode)}`} variant="outline" className="mt-4"><TrophyIcon size={18} />{t("viewCertificate")}</ButtonLink>}
          </div>
          <div className="flex items-center gap-4 border-t border-slate-100 pt-4 sm:flex-col sm:items-center sm:gap-2 sm:border-l sm:border-t-0 sm:pl-6 sm:pt-0">
            <ProgressRing value={completedCount} max={lessonCount} label={t("progress")} />
            <span className="text-xs tabular-nums text-slate-600">{t("courseProgress").replace("{done}", String(completedCount)).replace("{total}", String(lessonCount))}</span>
          </div>
        </div>
      </header>

      <ErrorText msg={error} />

      {allLessonsDone && (
        <Card className="flex animate-fade-in flex-col items-start gap-4 border-sun-200 bg-gradient-to-br from-sun-50 to-white sm:flex-row sm:items-center">
          <span className="flex h-12 w-12 shrink-0 animate-pop items-center justify-center rounded-xl bg-sun-400 text-ink shadow-card"><TrophyIcon size={24} /></span>
          <div className="min-w-0 flex-1">
            <p className="font-display text-lg font-medium text-slate-900">{t("allLessonsDoneTitle")}</p>
            <p className="text-sm text-slate-600">
              {courseDone ? t("allLessonsDoneComplete") : course.assessment && !course.assessment.passed ? t("allLessonsDoneQuiz") : t("allLessonsDoneWait")}
            </p>
          </div>
          {courseDone && certCode
            ? <ButtonLink href={`/certificates/${encodeURIComponent(certCode)}`}><TrophyIcon size={18} />{t("viewCertificate")}</ButtonLink>
            : course.assessment && !course.assessment.passed && <ButtonLink href={`/courses/${encodeURIComponent(course.id)}/assessment`}>{t("takeAssessment")}</ButtonLink>}
        </Card>
      )}

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-3 lg:col-span-2">
          {course.modules.length === 0 && <EmptyState title={t("noLessons")} />}
          {course.modules.map((module, mi) => {
            const done = module.lessons.filter((l) => !!l.completed_at).length;
            const open = !!openModules?.has(module.id);
            return (
              <details key={module.id} open={open} onToggle={(e) => setModuleOpen(module.id, e.currentTarget.open)}
                className="group rounded-xl border border-slate-200 bg-white shadow-card transition-shadow open:shadow-lift">
                <summary className="flex cursor-pointer items-center gap-3 rounded-xl p-4 transition-colors hover:bg-slate-50 sm:px-5">
                  <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold transition-colors duration-300 ${done === module.lessons.length && done > 0 ? "bg-brand-700 text-white" : "bg-slate-100 font-display text-slate-700"}`}>
                    {done === module.lessons.length && done > 0 ? <CheckIcon size={16} /> : mi + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold tracking-[-0.01em] text-slate-900">{module.title}</span>
                    <span className="block text-xs text-slate-500">{t("courseProgress").replace("{done}", String(done)).replace("{total}", String(module.lessons.length))}</span>
                  </span>
                  <ChevronDownIcon size={18} className="shrink-0 text-slate-400 transition-transform group-open:rotate-180" />
                </summary>
                <div className="space-y-3 border-t border-slate-100 p-3 sm:p-4">
                  {module.lessons.map((lesson) => {
                    const isNext = nextLesson?.id === lesson.id;
                    return (
                      <article key={lesson.id} id={`lesson-${lesson.id}`}
                        className={`relative scroll-mt-24 space-y-4 rounded-lg border p-4 transition-colors duration-500 sm:p-6 ${isNext ? "border-brand-300 bg-brand-50/30 shadow-card" : "border-slate-200"}`}>
                        {isNext && <span className="absolute -left-px bottom-4 top-4 w-[3px] rounded-r-full bg-brand-600" aria-hidden="true" />}
                        <div className="flex items-start justify-between gap-3">
                          <h3 tabIndex={-1} className="rounded font-display text-xl font-medium leading-snug text-slate-900">{lesson.title}</h3>
                          {lesson.completed_at
                            ? <Badge tone="green" className={justCompleted === lesson.id ? "animate-pop" : ""}><CheckIcon size={14} />{t("completed")}</Badge>
                            : isNext && <Badge tone="blue">{t("upNext")}</Badge>}
                        </div>
                        {lesson.content
                          ? <Markdown>{lesson.content}</Markdown>
                          : <p className="text-sm text-slate-500">{t("noLessonContent")}</p>}
                        {!lesson.completed_at && (
                          <Button variant={isNext ? "primary" : "outline"} loading={busyLesson === lesson.id} disabled={!!busyLesson} onClick={() => markComplete(lesson.id)}>
                            <CheckIcon size={16} />{t("markComplete")}
                          </Button>
                        )}
                      </article>
                    );
                  })}
                </div>
              </details>
            );
          })}
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <Card className="space-y-3">
            <div className="flex items-center gap-2">
              <ClipboardIcon size={18} className="text-brand-700" />
              <h2 className="font-semibold">{course.assessment?.title || t("courseAssessment")}</h2>
            </div>
            {course.assessment ? (
              <>
                <dl className="grid grid-cols-2 gap-2 text-sm">
                  <div className="rounded-lg bg-slate-50 p-3"><dt className="text-xs text-slate-500">{t("passMarkLabel")}</dt><dd className="mt-1 font-display text-2xl font-medium tabular-nums">{course.assessment.pass_mark}%</dd></div>
                  <div className="rounded-lg bg-slate-50 p-3"><dt className="text-xs text-slate-500">{t("bestScoreLabel")}</dt><dd className="mt-1 font-display text-2xl font-medium tabular-nums">{course.assessment.best_score !== null ? `${Math.round(course.assessment.best_score)}%` : "—"}</dd></div>
                </dl>
                {course.assessment.passed && <Alert tone="success">{t("assessmentPassed")}</Alert>}
                {course.assessment.passed && !courseDone && <p className="text-xs text-slate-600">{t("completeLessonsForCourse")}</p>}
                <ButtonLink href={`/courses/${encodeURIComponent(course.id)}/assessment`} variant={course.assessment.passed ? "outline" : "primary"} className="w-full">
                  {course.assessment.best_score !== null ? t("retakeAssessment") : t("takeAssessment")}
                </ButtonLink>
              </>
            ) : <p className="text-sm text-slate-500">{t("assessmentNotReady")}</p>}
          </Card>
        </aside>
      </div>
    </div>
  );
}
