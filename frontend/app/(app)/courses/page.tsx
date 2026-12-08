"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { api, post } from "@/lib/api";
import { useMe } from "@/lib/me";
import { useT } from "@/lib/i18n";
import type { Course, ProfileState, Roadmap } from "@/lib/types";
import { ArrowRightIcon, BookIcon, CheckIcon, MapIcon, SearchIcon, TrophyIcon } from "@/components/icons";
import { CourseCover } from "@/components/course-cover";
import { Badge, Button, ButtonLink, EmptyState, ErrorText, Input, PageHeader, PageSkeleton, ProgressBar } from "@/components/ui";

type Progress = { status: string; completed_lessons: number; lesson_count: number };

export default function Courses() {
  const { t } = useT();
  const me = useMe();
  const isLearner = me.roles.includes("learner");
  const [courses, setCourses] = useState<Course[] | null>(null);
  const [err, setErr] = useState("");
  const [query, setQuery] = useState("");
  const [enrolling, setEnrolling] = useState<string | null>(null);
  const [show, setShow] = useState<"all" | "mine" | "new">("all");
  // Extras for learners: progress in their courses, and each course's step on their roadmap.
  const [progress, setProgress] = useState<Record<string, Progress>>({});
  const [steps, setSteps] = useState<Record<string, number>>({});

  const loadProgress = useCallback(() => {
    if (!isLearner) return;
    api<ProfileState>("/learner/profile")
      .then((s) => setProgress(Object.fromEntries(s.courses.map((c) => [c.id, c]))))
      .catch(() => {});
  }, [isLearner]);
  const load = useCallback(() => api<Course[]>("/courses").then(setCourses).catch((e) => setErr(e.message)), []);
  useEffect(() => { load(); loadProgress(); }, [load, loadProgress]);
  useEffect(() => {
    if (!isLearner) return;
    api<{ roadmap: Roadmap | null }>("/roadmap/current")
      .then((r) => setSteps(Object.fromEntries((r.roadmap?.roadmap_items || []).map((i) => [i.courses.id, i.position]))))
      .catch(() => {});
  }, [isLearner]);

  async function enroll(id: string) {
    setEnrolling(id); setErr("");
    try { await post(`/courses/${id}/enroll`); await load(); loadProgress(); } catch (e: any) { setErr(e.message); }
    setEnrolling(null);
  }

  const counts = useMemo(() => {
    const list = courses || [];
    const mine = list.filter((c) => c.enrolled).length;
    return { all: list.length, mine, new: list.length - mine };
  }, [courses]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = courses || [];
    const matches = list
      .filter((c) => show === "all" || (show === "mine" ? c.enrolled : !c.enrolled))
      .filter((c) => !q || `${c.title} ${c.description || ""} ${c.level || ""}`.toLowerCase().includes(q));
    // Enrolled courses first so learners find what they're working on, then roadmap order.
    const step = (c: Course) => steps[c.id] ?? Number.MAX_SAFE_INTEGER;
    return [...matches].sort((a, b) => Number(b.enrolled) - Number(a.enrolled) || step(a) - step(b) || a.title.localeCompare(b.title));
  }, [courses, query, show, steps]);

  if (!courses) return err ? <ErrorText msg={err} /> : <PageSkeleton />;
  return (
    <>
      <PageHeader title={t("courses")} subtitle={t("coursesSubtitle")}
        action={courses.length > 0 && (
          <label className="relative block w-full sm:w-72">
            <span className="sr-only">{t("searchCourses")}</span>
            <SearchIcon size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <Input type="search" placeholder={t("searchCourses")} value={query} onChange={(e) => setQuery(e.target.value)} className="pl-10" />
          </label>
        )} />
      <ErrorText msg={err} />
      {courses.length === 0 ? (
        <EmptyState icon={<BookIcon />} title={t("noCoursesAvailable")} />
      ) : (
        <>
          <div role="group" aria-label={t("filterBy")} className="flex w-fit max-w-full gap-1 overflow-x-auto rounded-xl border border-slate-200 bg-white p-1 shadow-card">
            {([["all", t("filterAll")], ["mine", t("filterMine")], ["new", t("filterNew")]] as const).map(([key, label]) => (
              <button key={key} type="button" aria-pressed={show === key} onClick={() => setShow(key)}
                className={`inline-flex min-h-[36px] shrink-0 items-center gap-2 rounded-lg px-3 text-[13px] font-semibold transition-colors ${show === key ? "bg-ink text-white shadow-card" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"}`}>
                {label}
                <span className={`rounded-full px-1.5 text-[11px] tabular-nums ${show === key ? "bg-white/15 text-white" : "bg-slate-100 text-slate-500"}`}>{counts[key]}</span>
              </button>
            ))}
          </div>
          <p className="sr-only" aria-live="polite">{t("resultsCount").replace("{count}", String(filtered.length))}</p>
          {filtered.length === 0 && <EmptyState icon={<SearchIcon />} title={t("noMatches")} />}
          <ul className="space-y-3">
            {filtered.map((c) => (
              <li key={c.id}>
                <CourseRow course={c} progress={progress[c.id]} step={steps[c.id]}
                  enrolling={enrolling === c.id} busy={!!enrolling} onEnroll={() => enroll(c.id)} />
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

function CourseRow({ course: c, progress, step, enrolling, busy, onEnroll }:
  { course: Course; progress?: Progress; step?: number; enrolling: boolean; busy: boolean; onEnroll: () => void }) {
  const { t } = useT();
  const completed = progress?.status === "completed";
  const href = `/courses/${c.id}`;
  return (
    <article className={`group relative flex flex-col gap-4 rounded-2xl border bg-white p-4 shadow-card transition-colors sm:flex-row sm:items-center sm:gap-5 sm:p-5 ${c.enrolled ? "border-brand-200 hover:border-brand-300" : "border-slate-200 hover:border-slate-300"}`}>
      <div className="flex min-w-0 flex-1 items-start gap-4 sm:gap-5">
        <CourseCover title={c.title} size="sm" className="h-16 w-16 shrink-0 rounded-xl sm:hidden" />
        <CourseCover title={c.title} className="hidden h-28 w-28 shrink-0 rounded-xl sm:block" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            {c.level && <Badge dot={false} className="capitalize">{c.level}</Badge>}
            {step !== undefined && <Badge dot={false} tone="sun"><MapIcon size={12} />{t("roadmapStep").replace("{n}", String(step))}</Badge>}
            {completed
              ? <Badge tone="sun" dot={false}><TrophyIcon size={12} />{t("courseCompleted")}</Badge>
              : c.enrolled && <Badge tone="green" dot={false}><CheckIcon size={12} />{t("enrolled")}</Badge>}
          </div>
          <h2 className="mt-2 font-display text-[20px] font-medium leading-snug tracking-[-0.01em] text-slate-900">
            {c.enrolled ? <Link href={href} className="rounded hover:text-brand-700">{c.title}</Link> : c.title}
          </h2>
          {c.description && <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-slate-600">{c.description}</p>}
          {progress && progress.lesson_count > 0 && (
            <div className="mt-3 flex max-w-md items-center gap-3">
              <ProgressBar value={progress.completed_lessons} max={progress.lesson_count} label={t("progress")} className="flex-1" />
              <span className="shrink-0 text-xs tabular-nums text-slate-600">
                {t("courseProgress").replace("{done}", String(progress.completed_lessons)).replace("{total}", String(progress.lesson_count))}
              </span>
            </div>
          )}
        </div>
      </div>
      <div className="sm:w-40 sm:shrink-0">
        {c.enrolled
          ? <ButtonLink href={href} variant="outline" className="w-full">{t("openCourse")}<ArrowRightIcon size={16} /></ButtonLink>
          : <Button className="w-full" loading={enrolling} disabled={busy} onClick={onEnroll}>{t("enroll")}</Button>}
      </div>
    </article>
  );
}
