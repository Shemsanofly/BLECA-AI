"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { api, post } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { useT } from "@/lib/i18n";
import type { ReviewDetail, ReviewQuestion } from "@/lib/types";
import { Alert, Badge, Button, Card, ErrorText, Field, Input, PageHeader, PageSkeleton, Textarea, Toast } from "@/components/ui";

type Draft = Record<string, { points: string; comment: string }>;

const answerText = (value: unknown) =>
  value === null || value === undefined || value === "" ? null : Array.isArray(value) ? value.join(", ") : String(value);

export default function ReviewAttemptPage() {
  const { t, lang } = useT();
  const { attemptId } = useParams<{ attemptId: string }>();
  const [detail, setDetail] = useState<ReviewDetail | null>(null);
  const [draft, setDraft] = useState<Draft>({});
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const clearMsg = useCallback(() => setMsg(""), []);

  const apply = (d: ReviewDetail) => {
    setDetail(d);
    setDraft(Object.fromEntries(d.questions.filter(isWritten).map((q) => [q.id, {
      points: q.grade && q.grade.source !== "pending" ? String(q.grade.points) : "",
      comment: q.grade?.comment || "",
    }])));
  };
  useEffect(() => {
    api<ReviewDetail>(`/reviews/attempts/${encodeURIComponent(attemptId)}`).then(apply).catch((e) => setErr(e.message));
  }, [attemptId]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr("");
    const grades = Object.fromEntries(Object.entries(draft).filter(([, g]) => g.points !== "")
      .map(([id, g]) => [id, { points: Number(g.points), comment: g.comment.trim() || null }]));
    try { apply(await post<ReviewDetail>(`/reviews/attempts/${encodeURIComponent(attemptId)}`, { grades })); setMsg(t("reviewSaved")); }
    catch (e: any) { setErr(e.message); }
    setBusy(false);
  }

  if (!detail) return err ? <ErrorText msg={err} /> : <PageSkeleton rows={3} />;
  const written = detail.questions.filter(isWritten);
  const objective = detail.questions.filter((q) => !isWritten(q));
  const ready = written.some((q) => draft[q.id]?.points !== "");

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Link href="/admin/reviews" className="text-sm font-medium text-slate-600 hover:text-brand-700">← {t("backToReviews")}</Link>
      <PageHeader title={detail.learner_name || t("reviewAttempt")}
        subtitle={<>{detail.assessment_title} · {t("submitted").replace("{date}", formatDate(detail.submitted_at, lang, true))}</>}
        action={detail.score !== null && <Badge tone={detail.needs_review ? "amber" : "green"} className="text-sm">{t("score")}: {Math.round(detail.score)}%</Badge>} />
      <Toast msg={msg} onDone={clearMsg} />

      <form onSubmit={save} className="space-y-4">
        <h2 className="font-semibold">{t("writtenAnswers")}</h2>
        {written.map((q, i) => {
          const g = draft[q.id] || { points: "", comment: "" };
          const set = (changes: Partial<typeof g>) => setDraft((d) => ({ ...d, [q.id]: { ...g, ...changes } }));
          const answer = answerText(q.answer);
          return (
            <Card key={q.id} className="space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h3 className="font-medium">{i + 1}. {q.prompt}</h3>
                {q.grade && q.grade.source !== "pending" && (
                  <Badge tone={q.grade.source === "staff" ? "green" : "blue"}>
                    {t("gradedBy").replace("{source}", q.grade.source === "staff" ? t("sourceStaff") : t("sourceAi"))}
                  </Badge>
                )}
              </div>
              <div>
                <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">{t("learnerAnswer")}</p>
                {answer
                  ? <p className={`whitespace-pre-wrap rounded-xl bg-slate-50 p-3 text-sm ${q.type === "code" ? "font-mono" : ""}`}>{answer}</p>
                  : <p className="text-sm italic text-slate-500">{t("noAnswer")}</p>}
              </div>
              {answerText(q.reference_answer) && (
                <div>
                  <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">{t("referenceAnswer")}</p>
                  <p className="whitespace-pre-wrap rounded-xl border border-brand-100 bg-brand-50 p-3 text-sm">{answerText(q.reference_answer)}</p>
                </div>
              )}
              <div className="grid gap-3 sm:grid-cols-[10rem_1fr]">
                <Field label={t("pointsOutOf").replace("{max}", String(q.points))}>
                  <Input type="number" inputMode="decimal" min={0} max={q.points} step={0.5} value={g.points} onChange={(e) => set({ points: e.target.value })} />
                </Field>
                <Field label={t("reviewerComment")}>
                  <Textarea rows={2} maxLength={2000} value={g.comment} onChange={(e) => set({ comment: e.target.value })} />
                </Field>
              </div>
            </Card>
          );
        })}
        <ErrorText msg={err} />
        <Button loading={busy} disabled={!ready}>{t("saveReview")}</Button>
      </form>

      {objective.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-semibold">{t("otherAnswers")}</h2>
          <Card className="divide-y divide-slate-100 p-0 sm:p-0">
            {objective.map((q) => (
              <div key={q.id} className="flex items-start justify-between gap-3 p-3 text-sm">
                <span>{q.prompt}</span>
                <span className="shrink-0 text-slate-600">{t("autoGraded").replace("{points}", String(q.grade?.points ?? 0)).replace("{max}", String(q.points))}</span>
              </div>
            ))}
          </Card>
        </section>
      )}
      {written.length === 0 && <Alert tone="info">{t("noPendingReviews")}</Alert>}
    </div>
  );
}

function isWritten(q: ReviewQuestion) { return q.type === "short" || q.type === "code"; }
