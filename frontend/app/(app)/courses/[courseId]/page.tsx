"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { api, post } from "@/lib/api";
import { useT } from "@/lib/i18n";
import type { Certificate, CourseDetail } from "@/lib/types";
import { ArrowLeftIcon, CheckIcon, ChevronDownIcon, ClipboardIcon, TrophyIcon } from "@/components/icons";
import { Markdown } from "@/components/markdown-lazy";
import { Alert, Badge, Button, ButtonLink, Card, EmptyState, ErrorText, PageSkeleton, ProgressBar } from "@/components/ui";

export default function CourseDetailPage() {
  const { t } = useT();
  const params = useParams<{ courseId: string }>();
  const [course, setCourse] = useState<CourseDetail | null>(null);
  const [error, setError] = useState("");
  const [busyLesson, setBusyLesson] = useState<string | null>(null);
  const [certCode, setCertCode] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError("");
      setCourse(await api<CourseDetail>(`/courses/${encodeURIComponent(params.courseId)}`));
    } catch (e: any) {
      setError(e.message || t("courseLoadError"));
    }
  }, [params.courseId, t]);

  useEffect(() => { load(); }, [load]);
  const completed = course?.enrollment_status === "completed";
  useEffect(() => {
    if (!completed) return;
    api<Certificate[]>("/learner/certificates")
      .then((list) => setCertCode(list.find((c) => c.course_id === params.courseId)?.code || null)).catch(() => {});
  }, [completed, params.courseId]);

  async function markComplete(lessonId: string) {
    setBusyLesson(lessonId);
    try {
      await post(`/courses/${encodeURIComponent(params.courseId)}/lessons/${encodeURIComponent(lessonId)}/complete`);
      await load();
    } catch (e: any) {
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

  return (
    <div className="space-y-5">
      {back}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="mb-2 flex flex-wrap gap-2">
              {course.level && <Badge>{course.level}</Badge>}
              {courseDone && <Badge tone="green"><TrophyIcon size={14} />{t("courseCompleted")}</Badge>}
            </div>
            <h1 className="text-xl font-bold tracking-tight sm:text-2xl">{course.title}</h1>
            {course.description && <p className="mt-1 text-sm text-slate-600">{course.description}</p>}
          </div>
        </div>
        <div>
          <div className="mb-1.5 flex justify-between text-xs text-slate-600">
            <span>{t("progress")}</span>
            <span>{t("courseProgress").replace("{done}", String(completedCount)).replace("{total}", String(lessonCount))}</span>
          </div>
          <ProgressBar value={completedCount} max={lessonCount} label={t("progress")} />
        </div>
        {certCode && <ButtonLink href={`/certificates/${encodeURIComponent(certCode)}`} variant="outline"><TrophyIcon size={18} />{t("viewCertificate")}</ButtonLink>}
      </Card>

      <ErrorText msg={error} />

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-3 lg:col-span-2">
          {course.modules.length === 0 && <EmptyState title={t("noLessons")} />}
          {course.modules.map((module, mi) => {
            const done = module.lessons.filter((l) => !!l.completed_at).length;
            const containsNext = !!nextLesson && module.lessons.some((l) => l.id === nextLesson.id);
            const open = containsNext || (!nextLesson && mi === 0);
            return (
              <details key={module.id} open={open} className="group rounded-2xl border border-slate-200 bg-white shadow-sm">
                <summary className="flex cursor-pointer items-center gap-3 rounded-2xl p-4 hover:bg-slate-50">
                  <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${done === module.lessons.length && done > 0 ? "bg-brand-700 text-white" : "bg-slate-100 text-slate-700"}`}>
                    {done === module.lessons.length && done > 0 ? <CheckIcon size={16} /> : mi + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{module.title}</span>
                    <span className="block text-xs text-slate-500">{t("courseProgress").replace("{done}", String(done)).replace("{total}", String(module.lessons.length))}</span>
                  </span>
                  <ChevronDownIcon size={18} className="shrink-0 text-slate-400 transition-transform group-open:rotate-180" />
                </summary>
                <div className="space-y-3 border-t border-slate-100 p-4">
                  {module.lessons.map((lesson) => {
                    const isNext = nextLesson?.id === lesson.id;
                    return (
                      <article key={lesson.id} id={`lesson-${lesson.id}`}
                        className={`space-y-3 rounded-xl border p-4 ${isNext ? "border-brand-300 bg-brand-50/40" : "border-slate-200"}`}>
                        <div className="flex items-start justify-between gap-3">
                          <h3 className="font-semibold">{lesson.title}</h3>
                          {lesson.completed_at
                            ? <Badge tone="green"><CheckIcon size={14} />{t("completed")}</Badge>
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

        <aside className="lg:sticky lg:top-20 lg:self-start">
          <Card className="space-y-3">
            <div className="flex items-center gap-2">
              <ClipboardIcon size={18} className="text-brand-700" />
              <h2 className="font-semibold">{course.assessment?.title || t("courseAssessment")}</h2>
            </div>
            {course.assessment ? (
              <>
                <dl className="grid grid-cols-2 gap-2 text-sm">
                  <div className="rounded-xl bg-slate-50 p-3"><dt className="text-xs text-slate-500">{t("passMarkLabel")}</dt><dd className="font-semibold">{course.assessment.pass_mark}%</dd></div>
                  <div className="rounded-xl bg-slate-50 p-3"><dt className="text-xs text-slate-500">{t("bestScoreLabel")}</dt><dd className="font-semibold">{course.assessment.best_score !== null ? `${Math.round(course.assessment.best_score)}%` : "—"}</dd></div>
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
