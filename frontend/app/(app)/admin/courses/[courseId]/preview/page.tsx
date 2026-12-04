"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { api } from "@/lib/api";
import { useMe } from "@/lib/me";
import { useT } from "@/lib/i18n";
import type { CourseModule, ManagedCourse } from "@/lib/types";
import { CheckIcon, ClipboardIcon, EyeIcon, TrophyIcon, XIcon } from "@/components/icons";
import { CourseHeader, CourseModules } from "@/components/course-view";
import { Alert, Badge, Button, ButtonLink, Card, ErrorText, PageSkeleton } from "@/components/ui";

type QuizOption = { id: string; text: string };
type QuizQuestion = { id?: string; type: "mcq" | "multi"; prompt: string; options: QuizOption[]; correct_answer: string | string[]; points: number };
type Quiz = { title: string; pass_mark: number; questions: QuizQuestion[] };
type Answers = Record<number, string | string[]>;

const statusTone = (s: string) => (s === "published" ? "green" : s === "draft" ? "amber" : "slate");

/** Same rule as the server's grading: single choice must match, multi-select must match exactly. */
function isRight(q: QuizQuestion, answer: string | string[] | undefined) {
  if (q.type === "mcq") return answer === q.correct_answer;
  const want = new Set(Array.isArray(q.correct_answer) ? q.correct_answer : []);
  const got = Array.isArray(answer) ? answer : [];
  return got.length === want.size && got.every((x) => want.has(x));
}
const isCorrectOption = (q: QuizQuestion, id: string) => Array.isArray(q.correct_answer) ? q.correct_answer.includes(id) : q.correct_answer === id;

/**
 * Staff preview of a course as learners see it: the saved lessons in the learner layout,
 * and the quiz with instant marking. Progress and answers stay in this page only.
 */
export default function CoursePreviewPage() {
  const { t } = useT();
  const me = useMe();
  const isStaff = me.roles.includes("admin") || me.roles.includes("instructor");
  const params = useParams<{ courseId: string }>();
  const [course, setCourse] = useState<ManagedCourse | null>(null);
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [error, setError] = useState("");
  const [done, setDone] = useState<Set<string>>(new Set());
  const [justCompleted, setJustCompleted] = useState<string | null>(null);
  const [openModules, setOpenModules] = useState<Set<string> | null>(null);
  const [answers, setAnswers] = useState<Answers>({});
  const [checked, setChecked] = useState(false);

  const load = useCallback(async () => {
    const id = encodeURIComponent(params.courseId);
    try {
      const [c, q] = await Promise.all([api<ManagedCourse>(`/admin/courses/${id}`), api<Quiz | null>(`/admin/courses/${id}/assessment`)]);
      setCourse(c); setQuiz(q && q.questions?.length ? q : null);
      setOpenModules(new Set(c.modules[0] ? [c.modules[0].id] : []));
    } catch (e: any) {
      setError(e.message || t("courseLoadError"));
    }
  }, [params.courseId, t]);
  useEffect(() => { if (isStaff) load(); }, [isStaff, load]);

  const setModuleOpen = (id: string, open: boolean) => setOpenModules((cur) => {
    const set = new Set(cur || []);
    if (open) set.add(id); else set.delete(id);
    return set;
  });

  const editorHref = `/admin/courses?course=${encodeURIComponent(params.courseId)}`;
  if (!isStaff) return <Card><p className="text-sm">{t("managerNotAuthorized")}</p></Card>;
  if (error && !course) return <><ButtonLink href={editorHref} variant="outline" size="sm">{t("backToEditor")}</ButtonLink><ErrorText msg={error} /></>;
  if (!course) return <PageSkeleton rows={4} />;

  // The learner layout, with this preview's own progress in place of a learner's.
  const modules: CourseModule[] = course.modules.map((m) => ({
    ...m, lessons: m.lessons.map((l) => ({ ...l, completed_at: done.has(l.id) ? "preview" : null })),
  }));
  const allLessons = modules.flatMap((m) => m.lessons);
  const completedCount = allLessons.filter((l) => l.completed_at).length;
  const nextLesson = allLessons.find((l) => !l.completed_at);
  const allLessonsDone = allLessons.length > 0 && completedCount === allLessons.length;

  function complete(lessonId: string) {
    setDone((d) => new Set(d).add(lessonId)); setJustCompleted(lessonId);
    const next = allLessons.find((l) => !l.completed_at && l.id !== lessonId);
    const nextModule = next && modules.find((m) => m.lessons.some((l) => l.id === next.id));
    if (nextModule) setModuleOpen(nextModule.id, true);
  }
  function startOver() {
    setDone(new Set()); setJustCompleted(null); setAnswers({}); setChecked(false);
    setOpenModules(new Set(course!.modules[0] ? [course!.modules[0].id] : []));
    window.scrollTo({ top: 0 });
  }

  const totalPoints = quiz ? quiz.questions.reduce((n, q) => n + Number(q.points || 0), 0) : 0;
  const earned = quiz ? quiz.questions.reduce((n, q, i) => n + (isRight(q, answers[i]) ? Number(q.points || 0) : 0), 0) : 0;
  const score = totalPoints > 0 ? Math.round((earned / totalPoints) * 1000) / 10 : 0;
  const passed = !!quiz && score >= Number(quiz.pass_mark);

  const optionClass = (selected: boolean, right: boolean) => {
    if (checked && right) return "border-brand-500 bg-brand-50 ring-1 ring-brand-500";
    if (checked && selected) return "border-red-300 bg-red-50";
    return selected ? "border-brand-500 bg-brand-50 ring-1 ring-brand-500" : "border-slate-200 hover:border-slate-300 hover:bg-slate-50";
  };

  return (
    <div className="space-y-5">
      {/* What this page is, so nobody mistakes it for the live course. */}
      <div className="light-scope flex flex-col gap-3 rounded-xl bg-ink p-4 text-white shadow-lift dark:ring-1 dark:ring-white/10 sm:flex-row sm:items-center sm:p-5">
        <span className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white/10 text-sun-300 sm:flex" aria-hidden="true"><EyeIcon size={20} /></span>
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">{t("learnerPreview")}<Badge tone={statusTone(course.status)}>{t(course.status)}</Badge></p>
          <p className="mt-0.5 text-sm text-white/75">{t("previewBanner")}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="ghost" size="sm" className="!text-white hover:!bg-white/10" onClick={startOver}>{t("resetPreview")}</Button>
          <ButtonLink href={editorHref} variant="inverse" size="sm">{t("backToEditor")}</ButtonLink>
        </div>
      </div>

      <CourseHeader title={course.title} level={course.level} description={course.description} done={completedCount} total={allLessons.length} />

      {allLessonsDone && (
        <Card className="flex animate-fade-in flex-col items-start gap-4 border-sun-200 bg-gradient-to-br from-sun-50 to-white sm:flex-row sm:items-center">
          <span className="flex h-12 w-12 shrink-0 animate-pop items-center justify-center rounded-xl bg-sun-400 text-night shadow-card"><TrophyIcon size={24} /></span>
          <div className="min-w-0 flex-1">
            <p className="font-display text-lg font-medium text-slate-900">{t("allLessonsDoneTitle")}</p>
            <p className="text-sm text-slate-600">{quiz ? t("allLessonsDoneQuiz") : t("allLessonsDoneWait")}</p>
          </div>
          {quiz && <a href="#quiz-preview" className="inline-flex min-h-[44px] items-center rounded-lg bg-brand-700 px-4 text-sm font-semibold text-white shadow-card hover:bg-brand-800">{t("tryQuiz")}</a>}
        </Card>
      )}

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-3 lg:col-span-2">
          <CourseModules modules={modules} openModules={openModules} onToggle={setModuleOpen}
            nextLessonId={nextLesson?.id} justCompleted={justCompleted} onComplete={complete} />
        </div>
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <Card className="space-y-3">
            <div className="flex items-center gap-2">
              <ClipboardIcon size={18} className="text-brand-700" />
              <h2 className="font-semibold">{quiz?.title || t("courseAssessment")}</h2>
            </div>
            {quiz ? (
              <>
                <p className="text-sm text-slate-600">{t("questionsInQuiz").replace("{questions}", quiz.questions.length === 1 ? t("questionsOne") : t("questionsMany").replace("{count}", String(quiz.questions.length))).replace("{mark}", String(quiz.pass_mark))}</p>
                <a href="#quiz-preview" className="flex min-h-[44px] w-full items-center justify-center rounded-lg bg-brand-700 px-4 text-sm font-semibold text-white shadow-card hover:bg-brand-800">{t("tryQuiz")}</a>
              </>
            ) : <p className="text-sm text-slate-500">{t("noQuizYet")}</p>}
          </Card>
        </aside>
      </div>

      {quiz && (
        <section id="quiz-preview" aria-labelledby="quiz-preview-title" className="mx-auto max-w-2xl scroll-mt-24 space-y-4 pt-4">
          <div>
            <p className="eyebrow mb-2">{t("courseAssessment")}</p>
            <h2 id="quiz-preview-title" className="font-display text-2xl font-medium text-slate-900">{quiz.title}</h2>
          </div>
          {quiz.questions.map((q, i) => {
            const right = isRight(q, answers[i]);
            return (
              <fieldset key={q.id || i} disabled={checked} className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-card sm:p-5">
                <legend className="sr-only">{t("questionNumber").replace("{number}", String(i + 1))}</legend>
                <div className="flex items-start gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-600">{i + 1}</span>
                  <div className="min-w-0 flex-1">
                    <p className="whitespace-pre-wrap font-medium text-slate-900">{q.prompt}</p>
                    {q.type === "multi" && <p className="mt-0.5 text-xs text-slate-500">{t("multipleChoice")}</p>}
                  </div>
                  {checked && (right
                    ? <Badge tone="green"><CheckIcon size={12} />{t("correctTag")}</Badge>
                    : <Badge tone="red"><XIcon size={12} />{t("answerWrong")}</Badge>)}
                </div>
                {q.options.map((o) => {
                  const selected = q.type === "mcq" ? answers[i] === o.id : ((answers[i] as string[]) || []).includes(o.id);
                  const correct = isCorrectOption(q, o.id);
                  return (
                    <label key={o.id} className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm transition-colors ${optionClass(selected, correct)}`}>
                      <input type={q.type === "mcq" ? "radio" : "checkbox"} className="h-4 w-4" name={`preview-${i}`} checked={selected}
                        onChange={() => setAnswers((a) => {
                          if (q.type === "mcq") return { ...a, [i]: o.id };
                          const cur = (a[i] as string[]) || [];
                          return { ...a, [i]: cur.includes(o.id) ? cur.filter((x) => x !== o.id) : [...cur, o.id] };
                        })} />
                      <span className="min-w-0 flex-1">{o.text}</span>
                      {checked && correct && <span className="shrink-0 text-xs font-semibold text-brand-800">{t("correctAnswerIs")}</span>}
                    </label>
                  );
                })}
              </fieldset>
            );
          })}
          {checked ? (
            <div className="space-y-3" role="status">
              <Alert tone={passed ? "success" : "warning"}>
                <span className="font-semibold">{t("previewScore").replace("{score}", String(score))}. </span>
                {(passed ? t("previewWouldPass") : t("previewWouldFail")).replace("{mark}", String(quiz.pass_mark))}
              </Alert>
              <Button type="button" variant="outline" className="w-full" onClick={() => { setAnswers({}); setChecked(false); }}>{t("retry")}</Button>
            </div>
          ) : (
            <Button type="button" className="w-full" onClick={() => setChecked(true)}>{t("checkAnswers")}</Button>
          )}
        </section>
      )}
    </div>
  );
}
