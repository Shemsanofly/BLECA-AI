"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { api } from "@/lib/api";
import { useMe } from "@/lib/me";
import { useT } from "@/lib/i18n";
import type { CourseAnalytics } from "@/lib/types";
import { AlertIcon, ChartIcon, ClipboardIcon, TargetIcon, TrophyIcon, UsersIcon } from "@/components/icons";
import { BackLink, Badge, Card, EmptyState, ErrorText, PageHeader, PageSkeleton, Stat } from "@/components/ui";

const statusTone = (s: string) => (s === "published" ? "green" : s === "draft" ? "amber" : "slate");
const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

/** A rounded axis maximum (1, 2, 5 × 10ⁿ) so gridline labels are clean numbers. */
function niceMax(value: number) {
  if (value <= 0) return 1;
  const power = 10 ** Math.floor(Math.log10(value));
  const step = [1, 2, 5, 10].find((m) => m * power >= value) || 10;
  return step * power;
}

/** One row per item: name, a bar against 100%, and the figure. The figure is always printed, so
 *  nothing depends on hovering. Bars drop under the name on narrow screens. */
function MeterList({ rows }: { rows: { key: string; label: string; eyebrow?: string; percent: number; figure: string; detail: string; note?: React.ReactNode }[] }) {
  return (
    <ul className="space-y-3.5">
      {rows.map((r) => (
        <li key={r.key} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 sm:grid-cols-[minmax(0,15rem)_minmax(0,1fr)_3.5rem]">
          <div className="min-w-0">
            {r.eyebrow && <p className="truncate text-[11px] font-medium uppercase tracking-wider text-slate-500">{r.eyebrow}</p>}
            <p className="truncate text-sm font-medium text-slate-900" title={r.label}>{r.label}</p>
            <p className="text-xs text-slate-500">{r.detail}</p>
            {r.note}
          </div>
          <p className="text-right text-sm font-semibold tabular-nums text-slate-900 sm:order-last">{r.figure}</p>
          <div className="col-span-2 h-2 overflow-hidden rounded-full bg-brand-100 sm:col-span-1" aria-hidden="true">
            <div className="h-full rounded-full bg-brand-600 transition-[width] duration-700 ease-out" style={{ width: `${Math.max(0, Math.min(100, r.percent))}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** New enrolments per week as columns, with a tooltip on hover and keyboard focus and a table view. */
function WeeklyColumns({ weeks }: { weeks: CourseAnalytics["weekly"] }) {
  const { t, lang } = useT();
  const [active, setActive] = useState<number | null>(null);
  const dateFmt = new Intl.DateTimeFormat(lang === "sw" ? "sw" : "en", { day: "numeric", month: "short", timeZone: "UTC" });
  const label = (iso: string) => dateFmt.format(new Date(`${iso}T00:00:00Z`));
  const top = niceMax(Math.max(...weeks.map((w) => w.enrolled)));
  const peak = weeks.reduce((best, w, i) => (w.enrolled > weeks[best].enrolled ? i : best), 0);
  const last = weeks.length - 1;
  const describe = (w: CourseAnalytics["weekly"][number]) =>
    `${t("weekOf").replace("{date}", label(w.week_start))}: ${t("enrolmentsCount").replace("{count}", String(w.enrolled))}, ${t("completionsCount").replace("{count}", String(w.completed))}`;

  return (
    <div>
      <div className="relative ml-7 h-40">
        {/* Gridlines: hairline, solid, recessive. */}
        {[1, 0.5, 0].map((f) => (
          <div key={f} className={`absolute inset-x-0 border-t ${f === 0 ? "border-slate-300" : "border-slate-100"}`} style={{ bottom: `${f * 100}%` }} aria-hidden="true">
            <span className="absolute -left-7 -translate-y-1/2 text-[11px] tabular-nums text-slate-500">{fmt(top * f)}</span>
          </div>
        ))}
        <div className="absolute inset-0 flex items-end">
          {weeks.map((w, i) => {
            const showValue = i === last || (i === peak && w.enrolled > 0);
            return (
              <div key={w.week_start} tabIndex={0} role="img" aria-label={describe(w)}
                onPointerEnter={() => setActive(i)} onPointerLeave={() => setActive(null)} onFocus={() => setActive(i)} onBlur={() => setActive(null)}
                className="group relative flex h-full flex-1 items-end justify-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-brand-600">
                <div className={`relative w-full max-w-[24px] rounded-t-[4px] transition-colors ${active === i ? "bg-brand-800" : "bg-brand-600"}`}
                  style={{ height: `${(w.enrolled / top) * 100}%` }}>
                  {showValue && <span className="absolute -top-5 left-1/2 -translate-x-1/2 text-xs font-semibold tabular-nums text-slate-900" aria-hidden="true">{w.enrolled}</span>}
                </div>
                {active === i && (
                  <div role="presentation" className={`pointer-events-none absolute bottom-full z-10 mb-2 w-max max-w-[12rem] animate-fade-in rounded-lg bg-ink px-3 py-2 text-left shadow-pop ${i > weeks.length / 2 ? "right-0" : "left-0"}`}>
                    <p className="text-sm font-semibold text-white">{t("enrolmentsCount").replace("{count}", String(w.enrolled))}</p>
                    <p className="text-xs text-white/70">{t("completionsCount").replace("{count}", String(w.completed))}</p>
                    <p className="mt-0.5 text-xs text-white/70">{t("weekOf").replace("{date}", label(w.week_start))}</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
      <div className="ml-7 mt-2 flex" aria-hidden="true">
        {weeks.map((w, i) => (
          <span key={w.week_start} className="flex-1 text-center text-[11px] text-slate-500">{i % 2 === 1 || i === last ? label(w.week_start) : ""}</span>
        ))}
      </div>
      <details className="mt-4 text-sm">
        <summary className="inline-flex min-h-[32px] cursor-pointer items-center rounded-md text-xs font-semibold text-brand-700 hover:underline">{t("showAsTable")}</summary>
        <table className="mt-2 w-full text-left text-sm">
          <thead className="text-xs text-slate-500">
            <tr><th className="py-1.5 font-medium">{t("colWeek")}</th><th className="py-1.5 text-right font-medium">{t("colEnrolments")}</th><th className="py-1.5 text-right font-medium">{t("colCompletions")}</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {weeks.map((w) => (
              <tr key={w.week_start}><td className="py-1.5">{label(w.week_start)}</td><td className="py-1.5 text-right tabular-nums">{w.enrolled}</td><td className="py-1.5 text-right tabular-nums">{w.completed}</td></tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}

function Panel({ title, subtitle, icon, children }: { title: string; subtitle?: string; icon: React.ReactNode; children: React.ReactNode }) {
  const id = `panel-${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  return (
    <section aria-labelledby={id} className="rounded-xl border border-slate-200 bg-white shadow-card">
      <div className="flex items-start gap-3 border-b border-slate-100 px-4 py-3.5 sm:px-5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-100" aria-hidden="true">{icon}</span>
        <div className="min-w-0">
          <h2 id={id} className="text-[15px] font-semibold tracking-[-0.01em] text-slate-900">{title}</h2>
          {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
        </div>
      </div>
      <div className="p-4 sm:p-5">{children}</div>
    </section>
  );
}

export default function CourseAnalyticsPage() {
  const { t } = useT();
  const me = useMe();
  const isStaff = me.roles.includes("admin") || me.roles.includes("instructor");
  const params = useParams<{ courseId: string }>();
  const [data, setData] = useState<CourseAnalytics | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try { setData(await api<CourseAnalytics>(`/admin/courses/${encodeURIComponent(params.courseId)}/analytics`)); }
    catch (e: any) { setError(e.message || t("somethingWrong")); }
  }, [params.courseId, t]);
  useEffect(() => { if (isStaff) load(); }, [isStaff, load]);

  const editorHref = `/admin/courses?course=${encodeURIComponent(params.courseId)}`;
  const back = <BackLink href={editorHref}>{t("backToEditor")}</BackLink>;
  if (!isStaff) return <Card><p className="text-sm">{t("managerNotAuthorized")}</p></Card>;
  if (error && !data) return <div className="space-y-4">{back}<ErrorText msg={error} /></div>;
  if (!data) return <PageSkeleton rows={3} />;

  const quiz = data.quiz;
  // The lesson after which the share of learners falls the most: the likeliest place people give up.
  let drop: { index: number; points: number } | null = null;
  data.lessons.forEach((l, i) => {
    if (i === 0) return;
    const points = data.lessons[i - 1].percent - l.percent;
    if (points >= 10 && (!drop || points > drop.points)) drop = { index: i, points };
  });
  const dropAt = drop as { index: number; points: number } | null;
  const questions = quiz ? [...quiz.questions].sort((a, b) => (a.answered && b.answered ? a.percent_correct - b.percent_correct : b.answered - a.answered)) : [];

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        {back}
        <PageHeader eyebrow={t("courseAnalytics")} title={data.title} subtitle={t("analyticsIntro")}
          action={<Badge tone={statusTone(data.status)}>{t(data.status)}</Badge>} />
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label={t("statEnrolled")} value={data.enrolled} icon={<UsersIcon size={18} />}
          hint={t("avgProgressHint").replace("{pct}", fmt(data.average_progress))} />
        <Stat label={t("statStarted")} value={data.started} icon={<TargetIcon size={18} />}
          hint={t("ofEnrolled").replace("{pct}", fmt(data.enrolled ? Math.round((data.started / data.enrolled) * 1000) / 10 : 0))} />
        <Stat label={t("statCourseCompleted")} value={data.completed} icon={<TrophyIcon size={18} />}
          hint={t("ofEnrolled").replace("{pct}", fmt(data.completion_rate))} />
        <Stat label={t("statPassRate")} value={quiz && quiz.learners_attempted ? `${fmt(quiz.pass_rate)}%` : "—"} icon={<ClipboardIcon size={18} />}
          hint={quiz && quiz.learners_attempted
            ? t("passedOfTook").replace("{passed}", String(quiz.learners_passed)).replace("{took}", String(quiz.learners_attempted))
            : quiz ? t("notTakenYet") : t("noQuizYet")} />
      </div>

      {data.enrolled === 0 ? (
        <EmptyState icon={<ChartIcon size={26} />} title={t("noEnrolmentsYet")}
          body={data.status === "published" ? t("noEnrolmentsPublished") : t("noEnrolmentsDraft")} />
      ) : (
        <>
          <Panel title={t("enrolmentsByWeek")} subtitle={t("lastEightWeeks")} icon={<ChartIcon size={18} />}>
            <WeeklyColumns weeks={data.weekly} />
          </Panel>

          <Panel title={t("whereLearnersStop")} subtitle={t("whereLearnersStopHelp")} icon={<TargetIcon size={18} />}>
            {data.lessons.length === 0 ? <p className="text-sm text-slate-500">{t("noLessonsToTrack")}</p> : (
              <MeterList rows={data.lessons.map((l, i) => ({
                key: l.id, label: l.title, eyebrow: l.module_title, percent: l.percent, figure: `${fmt(l.percent)}%`,
                detail: t("learnersOf").replace("{count}", String(l.completed)).replace("{total}", String(data.enrolled)),
                note: dropAt?.index === i ? (
                  <p className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-sun-800"><AlertIcon size={13} />{t("biggestDrop").replace("{points}", fmt(dropAt.points))}</p>
                ) : undefined,
              }))} />
            )}
          </Panel>

          <Panel title={t("quizResults")} subtitle={quiz?.title} icon={<ClipboardIcon size={18} />}>
            {!quiz ? <p className="text-sm text-slate-500">{t("noQuizYet")}</p> : (
              <div className="space-y-6">
                <dl className="grid grid-cols-3 gap-3 text-sm">
                  <div className="rounded-lg bg-slate-50 p-3"><dt className="text-xs text-slate-500">{t("quizAttempts")}</dt><dd className="mt-1 text-xl font-semibold text-slate-900">{quiz.attempts}</dd></div>
                  <div className="rounded-lg bg-slate-50 p-3"><dt className="text-xs text-slate-500">{t("avgBestScore")}</dt><dd className="mt-1 text-xl font-semibold text-slate-900">{quiz.average_best_score === null ? "—" : `${fmt(quiz.average_best_score)}%`}</dd></div>
                  <div className="rounded-lg bg-slate-50 p-3"><dt className="text-xs text-slate-500">{t("passMarkLabel")}</dt><dd className="mt-1 text-xl font-semibold text-slate-900">{fmt(quiz.pass_mark)}%</dd></div>
                </dl>
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">{t("answeredCorrectly")}</h3>
                  <p className="mb-3 text-xs text-slate-500">{t("answeredCorrectlyHelp")}</p>
                  <MeterList rows={questions.map((q) => ({
                    key: q.id, label: q.prompt, eyebrow: t("questionNumber").replace("{number}", String(q.position)),
                    percent: q.percent_correct, figure: q.answered ? `${fmt(q.percent_correct)}%` : "—",
                    detail: q.answered ? t("correctOfAnswers").replace("{correct}", String(q.correct)).replace("{answered}", String(q.answered)) : t("noAnswersYet"),
                    note: q.answered >= 3 && q.percent_correct < 50 ? (
                      <p className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-sun-800"><AlertIcon size={13} />{t("mostMiss")}</p>
                    ) : undefined,
                  }))} />
                </div>
              </div>
            )}
          </Panel>
        </>
      )}
    </div>
  );
}
