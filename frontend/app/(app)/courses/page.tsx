"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { api, post } from "@/lib/api";
import { useT } from "@/lib/i18n";
import type { Course } from "@/lib/types";
import { BookIcon, CheckIcon, SearchIcon } from "@/components/icons";
import { Badge, Button, ButtonLink, EmptyState, ErrorText, Input, PageHeader, PageSkeleton } from "@/components/ui";

export default function Courses() {
  const { t } = useT();
  const [courses, setCourses] = useState<Course[] | null>(null);
  const [err, setErr] = useState("");
  const [query, setQuery] = useState("");
  const [enrolling, setEnrolling] = useState<string | null>(null);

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
    const matches = q ? list.filter((c) => `${c.title} ${c.description || ""} ${c.level || ""}`.toLowerCase().includes(q)) : list;
    // Enrolled courses first so learners find what they're working on.
    return [...matches].sort((a, b) => Number(b.enrolled) - Number(a.enrolled));
  }, [courses, query]);

  if (!courses) return err ? <ErrorText msg={err} /> : <PageSkeleton />;
  return (
    <>
      <PageHeader title={t("courses")} subtitle={t("coursesSubtitle")} />
      <ErrorText msg={err} />
      {courses.length === 0 ? (
        <EmptyState icon={<BookIcon />} title={t("noCoursesAvailable")} />
      ) : (
        <>
          {courses.length > 4 && (
            <label className="relative block">
              <span className="sr-only">{t("searchCourses")}</span>
              <SearchIcon size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <Input type="search" placeholder={t("searchCourses")} value={query} onChange={(e) => setQuery(e.target.value)} className="pl-10" />
            </label>
          )}
          {filtered.length === 0 && <p className="text-sm text-slate-600">{t("noMatches")}</p>}
          <div className="grid gap-4 md:grid-cols-2">
            {filtered.map((c) => (
              <article key={c.id} className="flex flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  {c.level && <Badge>{c.level}</Badge>}
                  {c.enrolled && <Badge tone="green"><CheckIcon size={14} />{t("enrolled")}</Badge>}
                </div>
                <h2 className="font-semibold text-slate-900">
                  {c.enrolled ? <Link href={`/courses/${c.id}`} className="hover:text-brand-700 hover:underline">{c.title}</Link> : c.title}
                </h2>
                {c.description && <p className="mt-1 line-clamp-3 text-sm text-slate-600">{c.description}</p>}
                <div className="mt-4 flex flex-1 items-end">
                  {c.enrolled
                    ? <ButtonLink href={`/courses/${c.id}`} variant="outline" className="w-full">{t("openCourse")}</ButtonLink>
                    : <Button className="w-full" loading={enrolling === c.id} disabled={!!enrolling} onClick={() => enroll(c.id)}>{t("enroll")}</Button>}
                </div>
              </article>
            ))}
          </div>
        </>
      )}
    </>
  );
}
