"use client";

import { useT } from "@/lib/i18n";
import type { CourseModule } from "@/lib/types";
import { CheckIcon, ChevronDownIcon } from "./icons";
import { CourseCover } from "./course-cover";
import { Markdown } from "./markdown-lazy";
import { Badge, Button, EmptyState, ProgressRing } from "./ui";

/**
 * The learner's view of a course: its header and its modules and lessons. Shared by the
 * learner course page and the staff "Preview as learner" page, so a preview always matches
 * what learners see.
 */
export function CourseHeader({ title, level, description, done, total, badges, children }: {
  title: string; level: string | null; description: string | null; done: number; total: number;
  badges?: React.ReactNode; children?: React.ReactNode;
}) {
  const { t } = useT();
  return (
    <header className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-card">
      <CourseCover title={title} className="h-24 sm:h-28" />
      <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:p-6">
        <div className="min-w-0 flex-1">
          <div className="mb-2 flex flex-wrap gap-2">
            {level && <Badge dot={false} className="capitalize">{level}</Badge>}
            {badges}
          </div>
          <h1 className="font-display text-[28px] font-medium leading-tight text-slate-900 text-balance sm:text-[32px]">{title}</h1>
          {description && <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-slate-600">{description}</p>}
          {children}
        </div>
        <div className="flex items-center gap-4 border-t border-slate-100 pt-4 sm:flex-col sm:items-center sm:gap-2 sm:border-l sm:border-t-0 sm:pl-6 sm:pt-0">
          <ProgressRing value={done} max={total} label={t("progress")} />
          <span className="text-xs tabular-nums text-slate-600">{t("courseProgress").replace("{done}", String(done)).replace("{total}", String(total))}</span>
        </div>
      </div>
    </header>
  );
}

export function CourseModules({ modules, openModules, onToggle, nextLessonId, justCompleted, busyLesson, onComplete }: {
  modules: CourseModule[];
  /** Ids of expanded modules; null until the page has chosen which to open first. */
  openModules: Set<string> | null;
  onToggle: (moduleId: string, open: boolean) => void;
  nextLessonId?: string;
  justCompleted?: string | null;
  busyLesson?: string | null;
  onComplete: (lessonId: string) => void;
}) {
  const { t } = useT();
  if (modules.length === 0) return <EmptyState title={t("noLessons")} />;
  return (
    <>
      {modules.map((module, mi) => {
        const done = module.lessons.filter((l) => !!l.completed_at).length;
        const allDone = done === module.lessons.length && done > 0;
        return (
          <details key={module.id} open={!!openModules?.has(module.id)} onToggle={(e) => onToggle(module.id, e.currentTarget.open)}
            className="group rounded-xl border border-slate-200 bg-white shadow-card transition-shadow open:shadow-lift">
            <summary className="flex cursor-pointer items-center gap-3 rounded-xl p-4 transition-colors hover:bg-slate-50 sm:px-5">
              <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold transition-colors duration-300 ${allDone ? "bg-brand-700 text-white" : "bg-slate-100 font-display text-slate-700"}`}>
                {allDone ? <CheckIcon size={16} /> : mi + 1}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold tracking-[-0.01em] text-slate-900">{module.title}</span>
                <span className="block text-xs text-slate-500">{t("courseProgress").replace("{done}", String(done)).replace("{total}", String(module.lessons.length))}</span>
              </span>
              <ChevronDownIcon size={18} className="shrink-0 text-slate-400 transition-transform group-open:rotate-180" />
            </summary>
            <div className="space-y-3 border-t border-slate-100 p-3 sm:p-4">
              {module.lessons.map((lesson) => {
                const isNext = nextLessonId === lesson.id;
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
                      <Button variant={isNext ? "primary" : "outline"} loading={busyLesson === lesson.id} disabled={!!busyLesson} onClick={() => onComplete(lesson.id)}>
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
    </>
  );
}
