"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { api, post } from "@/lib/api";
import { useT } from "@/lib/i18n";
import type { CourseDetail } from "@/lib/types";
import { Button, Card, ErrorText } from "@/components/ui";

export default function CourseDetailPage() {
  const { t } = useT();
  const params = useParams<{ courseId: string }>();
  const [course, setCourse] = useState<CourseDetail | null>(null);
  const [error, setError] = useState("");
  const [busyLesson, setBusyLesson] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError("");
      setCourse(await api<CourseDetail>(`/courses/${encodeURIComponent(params.courseId)}`));
    } catch (e: any) {
      setError(e.message || t("courseLoadError"));
    }
  }, [params.courseId, t]);

  useEffect(() => { load(); }, [load]);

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

  if (error && !course) return <><ErrorText msg={error} /><Link href="/courses">{t("backToCourses")}</Link></>;
  if (!course) return <p className="text-sm text-slate-500">{t("loading")}</p>;

  const lessonCount = course.modules.reduce((sum, module) => sum + module.lessons.length, 0);
  const completedCount = course.modules.reduce((sum, module) => sum + module.lessons.filter((lesson) => !!lesson.completed_at).length, 0);

  return (
    <div className="space-y-4">
      <Link href="/courses" className="text-sm text-brand-700 underline">{t("backToCourses")}</Link>
      <Card className="space-y-2">
        <h1 className="text-lg font-semibold">{course.title}</h1>
        {course.description && <p className="text-sm text-slate-600">{course.description}</p>}
        <p className="text-xs text-slate-500">{t("progress")}: {completedCount} / {lessonCount} {t("lessons")}</p>
        <div className="h-2 rounded-full bg-slate-100" role="progressbar" aria-valuemin={0} aria-valuemax={lessonCount} aria-valuenow={completedCount} aria-label={t("progress")}>
          <div className="h-2 rounded-full bg-brand-500" style={{ width: `${lessonCount ? completedCount / lessonCount * 100 : 0}%` }} />
        </div>
        {course.assessment ? <div className="space-y-2 border-t pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-medium">{course.assessment.title}</p>
            <p className="text-xs text-slate-600">{t("passMark").replace("{score}", String(course.assessment.pass_mark))}</p>
          </div>
          {course.assessment.best_score !== null && <p className="text-xs text-slate-600">{t("bestScore").replace("{score}", String(Math.round(course.assessment.best_score)))}</p>}
          {course.assessment.passed && <p className="text-xs font-medium text-green-700">{t("assessmentPassed")}</p>}
          <Link href={`/courses/${encodeURIComponent(course.id)}/assessment`}>
            <Button className="w-full" variant="outline">{t("takeAssessment")}</Button>
          </Link>
        </div> : <p className="border-t pt-3 text-xs text-slate-500">{t("assessmentNotReady")}</p>}
        {course.enrollment_status === "completed" && <p className="text-sm font-semibold text-green-700">{t("courseCompleted")}</p>}
      </Card>
      <ErrorText msg={error} />
      {course.modules.length === 0 && <Card><p className="text-sm text-slate-600">{t("noLessons")}</p></Card>}
      {course.modules.map((module) => (
        <section key={module.id} className="space-y-3">
          <h2 className="font-semibold">{module.title}</h2>
          {module.lessons.map((lesson) => (
            <Card key={lesson.id} className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <h3 className="text-sm font-semibold">{lesson.title}</h3>
                {lesson.completed_at && <span className="text-xs font-medium text-green-700">{t("completed")}</span>}
              </div>
              {lesson.content ? <p className="whitespace-pre-wrap text-sm text-slate-700">{lesson.content}</p> : <p className="text-xs text-slate-500">{t("noLessonContent")}</p>}
              <Button variant={lesson.completed_at ? "ghost" : "outline"} disabled={!!lesson.completed_at || busyLesson === lesson.id} onClick={() => markComplete(lesson.id)}>
                {lesson.completed_at ? t("completed") : busyLesson === lesson.id ? t("saving") : t("markComplete")}
              </Button>
            </Card>
          ))}
        </section>
      ))}
    </div>
  );
}
