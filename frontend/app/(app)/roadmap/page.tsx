"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { api, post } from "@/lib/api";
import { useT } from "@/lib/i18n";
import type { Course, Roadmap } from "@/lib/types";
import { CheckIcon, MapIcon, SparklesIcon } from "@/components/icons";
import { Badge, Button, ButtonLink, Card, ErrorText, Field, PageHeader, PageSkeleton, Select } from "@/components/ui";

const HOURS = [2, 5, 10, 15, 20];

export default function RoadmapPage() {
  const { t } = useT();
  const [rm, setRm] = useState<Roadmap | null | undefined>(undefined);
  const [enrolled, setEnrolled] = useState<Set<string>>(new Set());
  const [enrolling, setEnrolling] = useState<string | null>(null);
  const [hours, setHours] = useState(5);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const load = useCallback(async () => {
    try {
      // Enrollment comes from the server so the buttons stay correct after a reload.
      const [r, courses] = await Promise.all([
        api<{ roadmap: Roadmap | null }>("/roadmap/current"),
        api<Course[]>("/courses").catch(() => [] as Course[]),
      ]);
      setRm(r.roadmap);
      setEnrolled(new Set(courses.filter((c) => c.enrolled).map((c) => c.id)));
    } catch (e: any) { setErr(e.message); setRm(null); }
  }, []);
  useEffect(() => { load(); }, [load]);

  async function generate() {
    setBusy(true); setErr("");
    try { await post("/ai/roadmap", { hours_per_week: hours }); await load(); } catch (e: any) { setErr(e.message); }
    setBusy(false);
  }
  async function enroll(id: string) {
    setEnrolling(id); setErr("");
    try { await post(`/courses/${id}/enroll`); setEnrolled((s) => new Set(s).add(id)); } catch (e: any) { setErr(e.message); }
    setEnrolling(null);
  }

  if (rm === undefined) return <PageSkeleton rows={4} />;

  const hoursPicker = (
    <Field label={t("hoursPerWeek")}>
      <Select value={hours} onChange={(e) => setHours(Number(e.target.value))}>
        {HOURS.map((h) => <option key={h} value={h}>{h}</option>)}
      </Select>
    </Field>
  );

  return (
    <>
      <PageHeader title={t("roadmap")} subtitle={t("profileRoadmapIntro")} />
      <ErrorText msg={err} />
      {!rm ? (
        <Card className="mx-auto max-w-xl space-y-4">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-700"><MapIcon size={26} /></span>
            <p className="text-sm text-slate-600">{t("profileRoadmapIntro")}</p>
          </div>
          {hoursPicker}
          <Button className="w-full" onClick={generate} loading={busy}><SparklesIcon size={18} />{t("generate")}</Button>
        </Card>
      ) : (
        <div className="grid gap-5 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <div className="mb-5 flex items-start gap-3 rounded-2xl border border-brand-200 bg-brand-50 p-4 sm:p-5">
              <SparklesIcon className="mt-0.5 shrink-0 text-brand-700" />
              <p className="text-sm leading-relaxed text-slate-800">{rm.rationale}</p>
            </div>
            <ol className="relative space-y-4 border-l-2 border-brand-200 pl-6">
              {rm.roadmap_items.map((it) => {
                const isEnrolled = enrolled.has(it.courses.id);
                return (
                  <li key={it.courses.id} className="relative">
                    <span className={`absolute -left-[37px] top-4 flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ring-4 ring-slate-50 ${isEnrolled ? "bg-brand-600 text-white" : "bg-white text-brand-700 border-2 border-brand-300"}`}>
                      {isEnrolled ? <CheckIcon size={14} /> : it.position}
                    </span>
                    <Card className="space-y-3">
                      <div>
                        <div className="mb-1 flex flex-wrap items-center gap-2">
                          {it.courses.level && <Badge>{it.courses.level}</Badge>}
                          {isEnrolled && <Badge tone="green">{t("enrolled")}</Badge>}
                        </div>
                        <h2 className="font-semibold">
                          {isEnrolled ? <Link href={`/courses/${it.courses.id}`} className="hover:text-brand-700 hover:underline">{it.courses.title}</Link> : it.courses.title}
                        </h2>
                        <p className="mt-1 text-sm text-slate-600">{it.reason}</p>
                      </div>
                      {isEnrolled
                        ? <ButtonLink href={`/courses/${it.courses.id}`} variant="outline" size="sm">{t("openCourse")}</ButtonLink>
                        : <Button size="sm" loading={enrolling === it.courses.id} disabled={!!enrolling} onClick={() => enroll(it.courses.id)}>{t("enroll")}</Button>}
                    </Card>
                  </li>
                );
              })}
            </ol>
          </div>
          <aside className="lg:sticky lg:top-20 lg:self-start">
            <Card className="space-y-3">
              {hoursPicker}
              <Button variant="outline" className="w-full" onClick={generate} loading={busy}><SparklesIcon size={18} />{t("regenerate")}</Button>
            </Card>
          </aside>
        </div>
      )}
    </>
  );
}
