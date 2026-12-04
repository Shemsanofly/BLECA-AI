"use client";

import { useState } from "react";
import Link from "next/link";
import { post } from "@/lib/api";
import { useT } from "@/lib/i18n";
import type { AssessmentResult, Question } from "@/lib/types";
import { ArrowLeftIcon, ClipboardIcon, TrophyIcon } from "./icons";
import { Alert, Badge, Button, ButtonLink, Card, ErrorText, PageHeader, ProgressBar, Textarea } from "./ui";
import { Confetti, useCountUp } from "./celebrate";
import { useConfirm } from "@/components/confirm";

type Answers = Record<string, string | string[]>;

const isAnswered = (v: string | string[] | undefined) => Array.isArray(v) ? v.length > 0 : !!v && v.trim().length > 0;

function ScoreRing({ score, passed }: { score: number; passed?: boolean | null }) {
  const pct = Math.max(0, Math.min(100, Math.round(score)));
  const shown = useCountUp(pct); // the ring fills and the number counts up to the score
  const color = passed === false ? "#d97706" : "#059669";
  return (
    <div className="relative mx-auto h-32 w-32 animate-pop" role="img" aria-label={`${pct}%`}>
      <div className="h-full w-full rounded-full" style={{ background: `conic-gradient(${color} ${shown * 3.6}deg, rgb(var(--slate-200)) 0deg)` }} />
      <div className="absolute inset-3 flex items-center justify-center rounded-full bg-white">
        <span className="text-3xl font-bold tabular-nums text-slate-900" aria-hidden="true">{Math.round(shown)}%</span>
      </div>
    </div>
  );
}

export function AssessmentForm({ courseId }: { courseId?: string }) {
  const { t } = useT();
  const confirm = useConfirm();
  const [attempt, setAttempt] = useState<{ attempt_id: string; title: string; questions: Question[] } | null>(null);
  const [answers, setAnswers] = useState<Answers>({});
  const [result, setResult] = useState<AssessmentResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const courseHref = courseId ? `/courses/${encodeURIComponent(courseId)}` : "";

  async function start() {
    setBusy(true); setErr(""); setResult(null); setAnswers({});
    try {
      setAttempt(await post(courseId
        ? `/assessments/courses/${encodeURIComponent(courseId)}/start`
        : "/assessments/placement/start"));
      window.scrollTo({ top: 0 });
    } catch (e: any) { setErr(e.message); }
    setBusy(false);
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!attempt) return;
    const unanswered = attempt.questions.filter((q) => !isAnswered(answers[q.id])).length;
    if (unanswered > 0 && !(await confirm({ title: t("unansweredConfirm").replace("{count}", String(unanswered)), confirmLabel: t("submit") }))) return;
    setBusy(true); setErr("");
    try {
      setResult(await post<AssessmentResult>(`/assessments/attempts/${attempt.attempt_id}/submit`, { answers }));
      window.scrollTo({ top: 0 });
    }
    catch (e: any) { setErr(e.message); }
    setBusy(false);
  }
  const toggle = (qid: string, oid: string) => {
    const cur = (answers[qid] as string[]) || [];
    setAnswers({ ...answers, [qid]: cur.includes(oid) ? cur.filter((x) => x !== oid) : [...cur, oid] });
  };

  const back = courseId && (
    <Link href={courseHref} className="inline-flex items-center gap-1 text-sm font-medium text-slate-600 hover:text-brand-700">
      <ArrowLeftIcon size={16} />{t("backToCourse")}
    </Link>
  );

  if (result && courseId) return (
    <>
      {result.passed && <Confetti />}
      {back}
      <Card className="mx-auto max-w-xl space-y-4 text-center">
        <ScoreRing score={result.score} passed={result.passed} />
        <h1 className="text-xl font-bold">{result.course_completed ? t("courseCompleted") : result.passed ? t("assessmentPassed") : t("assessmentNotPassed")}</h1>
        {result.pass_mark !== null && result.pass_mark !== undefined && <p className="text-sm text-slate-600">{t("passMark").replace("{score}", String(result.pass_mark))}</p>}
        {result.feedback && <p className="text-left text-sm text-slate-700">{result.feedback}</p>}
        {result.course_completed && <Alert tone="success"><span className="inline-flex items-center gap-1"><TrophyIcon size={16} />{t("courseCompleted")}</span></Alert>}
        {result.passed && !result.course_completed && <Alert tone="info">{t("completeLessonsForCourse")}</Alert>}
        <div className="flex flex-col gap-2 sm:flex-row">
          {!result.passed && <Button className="flex-1" variant="outline" onClick={start} loading={busy}>{t("retakeAssessment")}</Button>}
          <ButtonLink href={courseHref} className="flex-1">{t("backToCourse")}</ButtonLink>
        </div>
      </Card>
    </>
  );

  if (result) return (
    <Card className="mx-auto max-w-xl space-y-5">
      <div className="text-center">
        <ScoreRing score={result.score} />
        <h1 className="mt-3 text-xl font-bold">{t("results")}</h1>
      </div>
      <div className="space-y-3">
        {result.skills.map((s) => (
          <div key={s.skill}>
            <div className="mb-1 flex justify-between text-sm"><span className="font-medium">{s.skill}</span><span className="text-slate-600">{t("level")} {s.level}/5</span></div>
            <ProgressBar value={s.percent} label={s.skill} />
          </div>
        ))}
      </div>
      {result.feedback && <p className="text-sm text-slate-700">{result.feedback}</p>}
      {(result.strengths.length > 0 || result.gaps.length > 0) && (
        <div className="grid gap-3 sm:grid-cols-2">
          {result.strengths.length > 0 && <div className="rounded-xl bg-brand-50 p-3">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-brand-800">{t("strengths")}</p>
            <div className="flex flex-wrap gap-1.5">{result.strengths.map((x) => <Badge key={x} tone="green">{x}</Badge>)}</div>
          </div>}
          {result.gaps.length > 0 && <div className="rounded-xl bg-amber-50 p-3">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-amber-800">{t("improve")}</p>
            <div className="flex flex-wrap gap-1.5">{result.gaps.map((x) => <Badge key={x} tone="amber">{x}</Badge>)}</div>
          </div>}
        </div>
      )}
      {result.short_answers_pending && <Alert tone="warning">{t("resultsPendingNote")}</Alert>}
      <ButtonLink href="/roadmap" className="w-full">{t("stepRoadmap")}</ButtonLink>
      {result.short_answers_pending && <ButtonLink href="/results" variant="outline" className="w-full">{t("viewResults")}</ButtonLink>}
    </Card>
  );

  if (!attempt) return (
    <>
      {back}
      <Card className="mx-auto max-w-xl space-y-4 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-700"><ClipboardIcon size={28} /></div>
        <h1 className="text-xl font-bold">{courseId ? t("takeAssessment") : t("stepAssessment")}</h1>
        <p className="text-sm text-slate-600">{courseId ? t("courseAssessmentIntro") : t("assessmentIntro")}</p>
        <ErrorText msg={err} />
        <Button className="w-full" onClick={start} loading={busy}>{t("start")}</Button>
      </Card>
    </>
  );

  const answeredCount = attempt.questions.filter((q) => isAnswered(answers[q.id])).length;
  const total = attempt.questions.length;
  const optionClass = (selected: boolean) =>
    `flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm transition-colors ${selected ? "border-brand-500 bg-brand-50 ring-1 ring-brand-500" : "border-slate-200 hover:border-slate-300 hover:bg-slate-50"}`;

  return (
    <form onSubmit={submit} className="mx-auto max-w-2xl space-y-4">
      {back}
      <PageHeader title={attempt.title} />
      {/* Sticky progress so learners always know how far along they are. */}
      <div className="sticky top-[57px] z-20 -mx-4 border-b border-slate-200 bg-slate-50/95 px-4 py-2 backdrop-blur">
        <div className="mb-1 flex justify-between text-xs text-slate-600">
          <span>{t("questionsAnswered").replace("{done}", String(answeredCount)).replace("{total}", String(total))}</span>
        </div>
        <ProgressBar value={answeredCount} max={total} label={t("progress")} />
      </div>
      {attempt.questions.map((q, i) => (
        <fieldset key={q.id} className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-card sm:p-5">
          <legend className="sr-only">{t("questionNumber").replace("{number}", String(i + 1))}</legend>
          <div className="flex items-start gap-3">
            <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${isAnswered(answers[q.id]) ? "bg-brand-700 text-white" : "bg-slate-100 text-slate-600"}`}>{i + 1}</span>
            <div className="min-w-0 flex-1">
              <p className="whitespace-pre-wrap font-medium text-slate-900">{q.prompt}</p>
              {q.type === "multi" && <p className="mt-0.5 text-xs text-slate-500">{t("multipleChoice")}</p>}
            </div>
          </div>
          {q.type === "mcq" && q.options?.map((o) => (
            <label key={o.id} className={optionClass(answers[q.id] === o.id)}>
              <input type="radio" className="h-4 w-4" name={q.id} checked={answers[q.id] === o.id} onChange={() => setAnswers({ ...answers, [q.id]: o.id })} />{o.text}
            </label>
          ))}
          {q.type === "multi" && q.options?.map((o) => {
            const sel = ((answers[q.id] as string[]) || []).includes(o.id);
            return (
              <label key={o.id} className={optionClass(sel)}>
                <input type="checkbox" className="h-4 w-4" checked={sel} onChange={() => toggle(q.id, o.id)} />{o.text}
              </label>
            );
          })}
          {(q.type === "short" || q.type === "code") && (
            <Textarea rows={q.type === "code" ? 8 : 4} spellCheck={q.type !== "code"} aria-label={q.prompt}
              className={q.type === "code" ? "font-mono text-sm" : ""}
              value={(answers[q.id] as string) || ""} onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })} />
          )}
        </fieldset>
      ))}
      <ErrorText msg={err} />
      <Button className="w-full" loading={busy}>{t("submit")}</Button>
    </form>
  );
}
