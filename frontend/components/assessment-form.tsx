"use client";

import { useState } from "react";
import Link from "next/link";
import { post } from "@/lib/api";
import { useT } from "@/lib/i18n";
import type { AssessmentResult, Question } from "@/lib/types";
import { Button, Card, ErrorText, Textarea } from "@/components/ui";

type Answers = Record<string, string | string[]>;

export function AssessmentForm({ courseId }: { courseId?: string }) {
  const { t } = useT();
  const [attempt, setAttempt] = useState<{ attempt_id: string; title: string; questions: Question[] } | null>(null);
  const [answers, setAnswers] = useState<Answers>({});
  const [result, setResult] = useState<AssessmentResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function start() {
    setBusy(true); setErr("");
    try {
      setAttempt(await post(courseId
        ? `/assessments/courses/${encodeURIComponent(courseId)}/start`
        : "/assessments/placement/start"));
    } catch (e: any) { setErr(e.message); }
    setBusy(false);
  }
  async function submit() {
    if (!attempt) return;
    setBusy(true); setErr("");
    try { setResult(await post<AssessmentResult>(`/assessments/attempts/${attempt.attempt_id}/submit`, { answers })); }
    catch (e: any) { setErr(e.message); }
    setBusy(false);
  }
  const toggle = (qid: string, oid: string) => {
    const cur = (answers[qid] as string[]) || [];
    setAnswers({ ...answers, [qid]: cur.includes(oid) ? cur.filter((x) => x !== oid) : [...cur, oid] });
  };

  if (result && courseId) return (
    <Card className="space-y-4">
      <h1 className="text-lg font-semibold">{result.course_completed ? t("courseCompleted") : result.passed ? t("assessmentPassed") : t("assessmentNotPassed")}</h1>
      <p className="text-2xl font-bold">{Math.round(result.score)}%</p>
      {result.pass_mark !== null && result.pass_mark !== undefined && <p className="text-sm text-slate-600">{t("passMark").replace("{score}", String(result.pass_mark))}</p>}
      <p className="text-sm">{result.feedback}</p>
      {result.passed && !result.course_completed && <p className="text-sm text-slate-600">{t("completeLessonsForCourse")}</p>}
      {result.course_completed && <p className="text-sm font-medium text-green-700">{t("courseCompleted")}</p>}
      <Link href={`/courses/${encodeURIComponent(courseId)}`}><Button className="w-full">{t("backToCourses")}</Button></Link>
    </Card>
  );

  if (result) return (
    <Card className="space-y-4">
      <h1 className="text-lg font-semibold">{t("results")}: {Math.round(result.score)}%</h1>
      <div className="space-y-2">
        {result.skills.map((s) => (
          <div key={s.skill}>
            <div className="flex justify-between text-sm"><span>{s.skill}</span><span>{t("level")} {s.level}/5</span></div>
            <div className="h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full bg-brand-500" style={{ width: `${s.percent}%` }} /></div>
          </div>
        ))}
      </div>
      <p className="text-sm">{result.feedback}</p>
      {result.strengths.length > 0 && <p className="text-sm"><b>{t("strengths")}:</b> {result.strengths.join(", ")}</p>}
      {result.gaps.length > 0 && <p className="text-sm"><b>{t("improve")}:</b> {result.gaps.join(", ")}</p>}
      {result.short_answers_pending && <p className="text-xs text-amber-700">{t("pendingReview")}</p>}
      <Link href="/roadmap"><Button className="w-full">{t("stepRoadmap")}</Button></Link>
    </Card>
  );

  if (!attempt) return (
    <Card className="space-y-3">
      <h1 className="text-lg font-semibold">{courseId ? t("takeAssessment") : t("stepAssessment")}</h1>
      <p className="text-sm text-slate-600">{courseId ? t("courseAssessmentIntro") : t("assessmentIntro")}</p>
      <ErrorText msg={err} />
      <Button className="w-full" onClick={start} disabled={busy}>{busy ? t("loading") : t("start")}</Button>
    </Card>
  );

  return (
    <div className="space-y-4">
      <h1 className="text-lg font-semibold">{attempt.title}</h1>
      {attempt.questions.map((q, i) => (
        <Card key={q.id} className="space-y-3">
          <p className="text-sm font-medium">{i + 1}. {q.prompt}</p>
          {q.type === "mcq" && q.options?.map((o) => (
            <label key={o.id} className="flex items-center gap-3 rounded-xl border p-3 text-sm">
              <input type="radio" name={q.id} checked={answers[q.id] === o.id} onChange={() => setAnswers({ ...answers, [q.id]: o.id })} />{o.text}
            </label>
          ))}
          {q.type === "multi" && q.options?.map((o) => (
            <label key={o.id} className="flex items-center gap-3 rounded-xl border p-3 text-sm">
              <input type="checkbox" checked={((answers[q.id] as string[]) || []).includes(o.id)} onChange={() => toggle(q.id, o.id)} />{o.text}
            </label>
          ))}
          {(q.type === "short" || q.type === "code") && (
            <Textarea rows={4} value={(answers[q.id] as string) || ""} onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })} />
          )}
        </Card>
      ))}
      <ErrorText msg={err} />
      <Button className="w-full" onClick={submit} disabled={busy}>{busy ? t("loading") : t("submit")}</Button>
    </div>
  );
}
