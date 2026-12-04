"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useMe } from "@/lib/me";
import { useT } from "@/lib/i18n";
import type { TutorReview, TutorReviewFilter } from "@/lib/types";
import { AlertIcon, BookIcon, ChatIcon, ThumbDownIcon, ThumbUpIcon } from "@/components/icons";
import { Markdown } from "@/components/markdown-lazy";
import { BackLink, Badge, Card, EmptyState, ErrorText, PageHeader, Skeleton, Stat } from "@/components/ui";

const FILTERS: TutorReviewFilter[] = ["unhelpful", "ungrounded", "helpful"];
const pct = (part: number, whole: number) => (whole ? Math.round((part / whole) * 100) : 0);

/** Tutor answers for staff to check, so they can improve materials where the tutor falls short. */
export default function TutorAnswers() {
  const me = useMe();
  const { t, lang } = useT();
  const isStaff = me.roles.includes("admin") || me.roles.includes("instructor");
  const [filter, setFilter] = useState<TutorReviewFilter>("unhelpful");
  const [data, setData] = useState<TutorReview | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");

  useEffect(() => {
    if (!isStaff) return;
    let cancelled = false;
    setLoading(true); setErr("");
    api<TutorReview>(`/tutor/review?filter=${filter}`)
      .then((d) => { if (!cancelled) setData(d); })
      .catch((e) => { if (!cancelled) setErr(e.message); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [filter, isStaff]);

  if (!isStaff) return <Card><p className="text-sm">{t("managerNotAuthorized")}</p></Card>;

  const s = data?.summary;
  const dateFmt = new Intl.DateTimeFormat(lang === "sw" ? "sw" : "en", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const label: Record<TutorReviewFilter, string> = { unhelpful: t("filterUnhelpful"), ungrounded: t("filterUngrounded"), helpful: t("filterHelpful") };
  const count: Record<TutorReviewFilter, number | undefined> = { unhelpful: s?.unhelpful, ungrounded: s?.ungrounded, helpful: s?.helpful };
  const empty: Record<TutorReviewFilter, string> = { unhelpful: t("emptyUnhelpful"), ungrounded: t("emptyUngrounded"), helpful: t("emptyHelpful") };

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <BackLink href="/admin">{t("admin")}</BackLink>
        <PageHeader eyebrow={t("navManage")} title={t("tutorAnswers")} subtitle={t("tutorAnswersIntro")} />
      </div>
      <ErrorText msg={err} />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Stat label={t("statTutorAnswers")} value={s ? s.answers : "—"} icon={<ChatIcon size={18} />} />
        <Stat label={t("statRatedHelpful")} value={s ? (s.rated ? `${pct(s.helpful, s.rated)}%` : "—") : "—"} icon={<ThumbUpIcon size={18} />}
          hint={s && (s.rated ? t("ofRatings").replace("{helpful}", String(s.helpful)).replace("{rated}", String(s.rated)) : t("noRatingsYet"))} />
        <Stat label={t("statNotHelpful")} value={s ? s.unhelpful : "—"} icon={<ThumbDownIcon size={18} />}
          className={s?.unhelpful ? "border-sun-300 bg-sun-50/60" : ""} />
        <Stat label={t("statNoSources")} value={s ? `${pct(s.ungrounded, s.answers)}%` : "—"} icon={<BookIcon size={18} />}
          hint={s && t("answersCount").replace("{count}", String(s.ungrounded))} />
      </div>

      <section aria-labelledby="answers-title" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="answers-title" className="text-[15px] font-semibold tracking-[-0.01em] text-slate-900">{t("answersToCheck")}</h2>
          <div role="group" aria-label={t("filterAnswers")} className="flex flex-wrap gap-1">
            {FILTERS.map((f) => (
              <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)}
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-3 text-[13px] font-medium transition-colors ${filter === f ? "bg-ink text-white" : "bg-white text-slate-700 ring-1 ring-inset ring-slate-200 hover:bg-slate-50"}`}>
                {label[f]}
                {count[f] !== undefined && <span className={`tabular-nums ${filter === f ? "text-white/70" : "text-slate-500"}`}>{count[f]}</span>}
              </button>
            ))}
          </div>
        </div>
        {filter === "ungrounded" && (
          <p className="flex items-start gap-2 text-sm leading-relaxed text-slate-600"><AlertIcon size={16} className="mt-0.5 shrink-0 text-sun-700" />{t("ungroundedHint")}</p>
        )}

        {loading && !data ? (
          <div className="space-y-3" aria-hidden="true">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-36 w-full" />)}</div>
        ) : data && data.items.length === 0 ? (
          <EmptyState icon={<ChatIcon size={26} />} title={empty[filter]} />
        ) : (
          <ul className={`space-y-3 transition-opacity ${loading ? "opacity-60" : ""}`} aria-busy={loading}>
            {data?.items.map((item) => (
              <li key={item.id}>
                <article aria-label={item.question || t("tutorAnswer")} className="rounded-xl border border-slate-200 bg-white shadow-card">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-slate-100 px-4 py-2.5 sm:px-5">
                    <p className="mr-auto min-w-0 truncate text-xs text-slate-500">
                      <span className="font-medium text-slate-700">{item.course_title || t("askedAcrossCourses")}</span> · {dateFmt.format(new Date(item.created_at))}
                    </p>
                    <Badge tone={item.grounded ? "green" : "amber"}>{item.grounded ? t("fromMaterials") : t("generalGuidance")}</Badge>
                    {item.helpful !== null && (
                      <Badge tone={item.helpful ? "green" : "red"} dot={false}>
                        {item.helpful ? <ThumbUpIcon size={12} /> : <ThumbDownIcon size={12} />}{item.helpful ? t("ratedHelpful") : t("ratedNotHelpful")}
                      </Badge>
                    )}
                  </div>
                  <div className="space-y-3 p-4 sm:p-5">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{t("learnerQuestion")}</p>
                      <p className="mt-1 whitespace-pre-wrap text-[15px] font-medium leading-relaxed text-slate-900">{item.question || "—"}</p>
                    </div>
                    {item.comment && (
                      <blockquote className="rounded-lg border-l-2 border-sun-400 bg-sun-50/60 px-3 py-2 text-sm text-slate-800">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-sun-900">{t("learnerComment")}</p>
                        <p className="mt-0.5 whitespace-pre-wrap">{item.comment}</p>
                      </blockquote>
                    )}
                    <details className="group rounded-lg border border-slate-200 bg-slate-50/60">
                      <summary className="flex min-h-[40px] cursor-pointer items-center px-3 text-sm font-semibold text-brand-700">{t("showTutorAnswer")}</summary>
                      <div className="border-t border-slate-200 px-3 py-3"><Markdown variant="chat">{item.answer}</Markdown></div>
                    </details>
                  </div>
                </article>
              </li>
            ))}
          </ul>
        )}
        <p className="text-xs text-slate-500">{t("tutorReviewPrivacy")}</p>
      </section>
    </div>
  );
}
