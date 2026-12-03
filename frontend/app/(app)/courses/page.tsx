"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { api, post } from "@/lib/api";
import { useT } from "@/lib/i18n";
import type { Course } from "@/lib/types";
import { ArrowRightIcon, BookIcon, CheckIcon, SearchIcon } from "@/components/icons";
import { CourseCover } from "@/components/course-cover";
import { Badge, Button, ButtonLink, EmptyState, ErrorText, Input, PageHeader, PageSkeleton } from "@/components/ui";

export default function Courses() {
  const { t } = useT();
  const [courses, setCourses] = useState<Course[] | null>(null);
  const [err, setErr] = useState("");
  const [query, setQuery] = useState("");
  const [enrolling, setEnrolling] = useState<string | null>(null);
  const [show, setShow] = useState<"all" | "mine" | "new">("all");

  const load = useCallback(() => api<Course[]>("/courses").then(setCourses).catch((e) => setErr(e.message)), []);
  useEffect(() => { load(); }, [load]);

  async function enroll(id: string) {
    setEnrolling(id); setErr("");
    try { await post(`/courses/${id}/enroll`); await load(); } catch (e: any) { setErr(e.message); }
    setEnrolling(null);
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = courses || [];
    const matches = list
      .filter((c) => show === "all" || (show === "mine" ? c.enrolled : !c.enrolled))
      .filter((c) => !q || `${c.title} ${c.description || ""} ${c.level || ""}`.toLowerCase().includes(q));
    // Enrolled courses first so learners find what they're working on.
    return [...matches].sort((a, b) => Number(b.enrolled) - Number(a.enrolled));
  }, [courses, query, show]);

  if (!courses) return err ? <ErrorText msg={err} /> : <PageSkeleton />;
  return (
    <>
      <PageHeader title={t("courses")} subtitle={t("coursesSubtitle")} />
      <ErrorText msg={err} />
      {courses.length === 0 ? (
        <EmptyState icon={<BookIcon />} title={t("noCoursesAvailable")} />
      ) : (
        <>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div role="group" aria-label={t("filterBy")} className="inline-flex w-fit rounded-lg border border-slate-200 bg-white p-1 shadow-card">
              {([["all", t("filterAll")], ["mine", t("filterMine")], ["new", t("filterNew")]] as const).map(([key, label]) => (
                <button key={key} type="button" aria-pressed={show === key} onClick={() => setShow(key)}
                  className={`min-h-[34px] rounded-md px-3 text-[13px] font-semibold transition-colors ${show === key ? "bg-ink text-white shadow-card" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"}`}>
                  {label}
                </button>
              ))}
            </div>
            <label className="relative block sm:w-72">
              <span className="sr-only">{t("searchCourses")}</span>
              <SearchIcon size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <Input type="search" placeholder={t("searchCourses")} value={query} onChange={(e) => setQuery(e.target.value)} className="pl-10" />
            </label>
          </div>
          <p className="sr-only" aria-live="polite">{t("resultsCount").replace("{count}", String(filtered.length))}</p>
          {filtered.length === 0 && <EmptyState icon={<SearchIcon />} title={t("noMatches")} />}
          <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {filtered.map((c) => (
              <li key={c.id} className="flex"><article className="group flex w-full flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-card transition duration-200 hover:-translate-y-0.5 hover:shadow-lift">
                <CourseCover title={c.title} className="h-28 transition-transform duration-500 group-hover:scale-[1.02]" />
                <div className="flex flex-1 flex-col p-5">
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    {c.level && <Badge dot={false} className="capitalize">{c.level}</Badge>}
                    {c.enrolled && <Badge tone="green"><CheckIcon size={12} />{t("enrolled")}</Badge>}
                  </div>
                  <h2 className="text-[17px] font-semibold leading-snug tracking-[-0.01em] text-slate-900">
                    {c.enrolled ? <Link href={`/courses/${c.id}`} className="rounded hover:text-brand-700">{c.title}</Link> : c.title}
                  </h2>
                  {c.description && <p className="mt-1.5 line-clamp-3 text-sm leading-relaxed text-slate-600">{c.description}</p>}
                  <div className="mt-5 flex flex-1 items-end">
                    {c.enrolled
                      ? <ButtonLink href={`/courses/${c.id}`} variant="outline" className="w-full">{t("openCourse")}<ArrowRightIcon size={16} /></ButtonLink>
                      : <Button className="w-full" loading={enrolling === c.id} disabled={!!enrolling} onClick={() => enroll(c.id)}>{t("enroll")}</Button>}
                  </div>
                </div>
              </article></li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
