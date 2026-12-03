"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { useT } from "@/lib/i18n";
import type { ResultItem } from "@/lib/types";
import { ChevronDownIcon, ClipboardIcon } from "@/components/icons";
import { Badge, EmptyState, ErrorText, PageHeader, PageSkeleton } from "@/components/ui";

const answerText = (v: unknown) => (v === null || v === undefined || v === "" ? null : Array.isArray(v) ? v.join(", ") : String(v));

export default function ResultsPage() {
  const { t, lang } = useT();
  const [items, setItems] = useState<ResultItem[] | null>(null);
  const [err, setErr] = useState("");

  useEffect(() => { api<ResultItem[]>("/learner/results").then(setItems).catch((e) => setErr(e.message)); }, []);

  if (!items) return err ? <ErrorText msg={err} /> : <PageSkeleton rows={3} />;
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageHeader title={t("myResults")} subtitle={t("resultsIntro")} />
      {items.length === 0 ? <EmptyState icon={<ClipboardIcon />} title={t("noResults")} /> : (
        <ul className="space-y-3">
          {items.map((r) => {
            const title = r.assessment_type === "placement" ? t("placementAssessment") : r.assessment_title;
            const status = r.needs_review
              ? <Badge tone="amber">{t("waitingReview")}</Badge>
              : r.passed === true ? <Badge tone="green">{t("assessmentPassed")}</Badge>
              : r.passed === false ? <Badge tone="red">{t("notPassed")}</Badge>
              : r.reviewed_at ? <Badge tone="blue">{t("reviewedOn").replace("{date}", formatDate(r.reviewed_at, lang))}</Badge> : null;
            return (
              <li key={r.id} className="rounded-xl border border-slate-200 bg-white shadow-card">
                <details className="group" open={r.written.some((w) => w.comment) || undefined}>
                  <summary className="flex cursor-pointer items-center gap-3 rounded-2xl p-4 hover:bg-slate-50">
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">{title}</span>
                      {r.course_title && <span className="block text-sm text-slate-600">{r.course_title}</span>}
                      <span className="block text-xs text-slate-500">{t("submitted").replace("{date}", formatDate(r.submitted_at, lang))}</span>
                      <span className="mt-1.5 flex flex-wrap gap-1.5">{status}</span>
                    </span>
                    {r.score !== null && <span className="text-2xl font-bold text-slate-900">{Math.round(r.score)}%</span>}
                    {r.written.length > 0 && <ChevronDownIcon size={18} className="shrink-0 text-slate-400 transition-transform group-open:rotate-180" />}
                  </summary>
                  {r.written.length > 0 && (
                    <div className="space-y-3 border-t border-slate-100 p-4">
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t("writtenAnswers")}</p>
                      {r.written.map((w, i) => (
                        <div key={i} className="space-y-2 rounded-xl bg-slate-50 p-3">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <p className="font-medium">{w.prompt}</p>
                            {w.points !== null
                              ? <Badge tone="green">{t("pointsOf").replace("{points}", String(w.points)).replace("{max}", String(w.max))}</Badge>
                              : <Badge tone="amber">{t("waitingReview")}</Badge>}
                          </div>
                          <div>
                            <p className="text-xs text-slate-500">{t("yourAnswer")}</p>
                            <p className="whitespace-pre-wrap text-sm text-slate-800">{answerText(w.answer) || <i className="text-slate-500">{t("noAnswer")}</i>}</p>
                          </div>
                          {w.comment && (
                            <div className="rounded-lg border-l-4 border-brand-300 bg-white p-2.5">
                              <p className="text-xs font-semibold text-brand-800">{t("reviewerFeedback")}</p>
                              <p className="whitespace-pre-wrap text-sm text-slate-800">{w.comment}</p>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </details>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
