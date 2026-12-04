"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { api, post } from "@/lib/api";
import { useT } from "@/lib/i18n";
import type { Certificate, CourseDetail } from "@/lib/types";
import { ArrowLeftIcon, ClipboardIcon, TrophyIcon } from "@/components/icons";
import { CourseHeader, CourseModules } from "@/components/course-view";
import { Confetti, usePrefersReducedMotion } from "@/components/celebrate";
import { Alert, Badge, ButtonLink, Card, ErrorText, PageSkeleton } from "@/components/ui";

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
      const c = await api<CourseDetail>(`/courses/${encodeURIComponent(params.courseId)}`);
      setCourse(c);
      // Decided together with the course, so the page is first drawn with the module open
      // (opening it a moment later would push everything below it down).
      setOpenModules((cur) => {
        if (cur) return cur;
        const next = c.modules.find((m) => m.lessons.some((l) => !l.completed_at));
        return new Set([(next || c.modules[0])?.id].filter(Boolean) as string[]);
      });
    } catch (e: any) {
      setError(e.message || t("courseLoadError"));
    }
  }, [params.courseId, t]);

  useEffect(() => { load(); }, [load]);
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
      <CourseHeader title={course.title} level={course.level} description={course.description} done={completedCount} total={lessonCount}
        badges={courseDone && <Badge tone="sun"><TrophyIcon size={12} />{t("courseCompleted")}</Badge>}>
        {certCode && <ButtonLink href={`/certificates/${encodeURIComponent(certCode)}`} variant="outline" className="mt-4"><TrophyIcon size={18} />{t("viewCertificate")}</ButtonLink>}
      </CourseHeader>

      <ErrorText msg={error} />

      {allLessonsDone && (
        <Card className="flex animate-fade-in flex-col items-start gap-4 border-sun-200 bg-gradient-to-br from-sun-50 to-white sm:flex-row sm:items-center">
          <span className="flex h-12 w-12 shrink-0 animate-pop items-center justify-center rounded-xl bg-sun-400 text-night shadow-card"><TrophyIcon size={24} /></span>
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
          <CourseModules modules={course.modules} openModules={openModules} onToggle={setModuleOpen}
            nextLessonId={nextLesson?.id} justCompleted={justCompleted} busyLesson={busyLesson} onComplete={markComplete} />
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
