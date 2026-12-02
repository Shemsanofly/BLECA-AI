"use client";
import { useEffect, useRef, useState } from "react";
import { api, post } from "@/lib/api";
import { useT } from "@/lib/i18n";
import type { Course, TutorReply } from "@/lib/types";
import { BookIcon, ChatIcon, PlusIcon, SendIcon, SparklesIcon } from "@/components/icons";
import { Badge, Button, ErrorText, Select, Textarea } from "@/components/ui";

interface Msg { role: "user" | "assistant"; text: string; grounded?: boolean; exercise?: string | null }

export default function Tutor() {
  const { t } = useT();
  const [courses, setCourses] = useState<Course[]>([]);
  const [courseId, setCourseId] = useState("");
  const [convId, setConvId] = useState<string | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const bottom = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);

  useEffect(() => { api<Course[]>("/courses").then((c) => setCourses(c.filter((x) => x.enrolled))).catch(() => {}); }, []);
  useEffect(() => { bottom.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [msgs, busy]);
  // Grow the composer with its content, up to a limit.
  useEffect(() => {
    const el = box.current; if (!el) return;
    el.style.height = "auto"; el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [q]);

  async function ask(question: string) {
    question = question.trim(); if (!question || busy) return;
    setQ(""); setErr(""); setBusy(true);
    setMsgs((m) => [...m, { role: "user", text: question }]);
    try {
      const r = await post<TutorReply>("/ai/tutor", { question, course_id: courseId || null, conversation_id: convId });
      setConvId(r.conversation_id);
      setMsgs((m) => [...m, { role: "assistant", text: r.answer, grounded: r.grounded, exercise: r.practice_exercise }]);
    } catch (e: any) {
      setErr(e.message);
      // Give the question back so the learner doesn't have to retype it.
      setMsgs((m) => m.slice(0, -1)); setQ(question);
    }
    setBusy(false);
    box.current?.focus();
  }

  function reset() { setConvId(null); setMsgs([]); setErr(""); }
  function newChat() { reset(); box.current?.focus(); }

  const suggestions = [t("tutorSuggest1"), t("tutorSuggest2"), t("tutorSuggest3")];

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-xl font-bold tracking-tight sm:text-2xl">{t("tutor")}</h1>
        {msgs.length > 0 && <Button variant="outline" size="sm" onClick={newChat}><PlusIcon size={16} />{t("newChat")}</Button>}
      </div>
      <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-1 pl-3 shadow-sm">
        <BookIcon size={18} className="shrink-0 text-slate-500" />
        <span className="sr-only">{t("tutorScope")}</span>
        <Select className="!border-0 focus:!ring-0" value={courseId} onChange={(e) => { setCourseId(e.target.value); reset(); }}>
          <option value="">{t("allEnrolledMaterials")}</option>
          {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
        </Select>
      </label>
      {courses.length === 0 && <p className="text-xs text-slate-600">{t("noEnrolledCourses")}</p>}

      <div className="min-h-[40vh] space-y-4" aria-live="polite">
        {msgs.length === 0 && !busy && (
          <div className="flex flex-col items-center py-8 text-center">
            <span className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-700"><ChatIcon size={28} /></span>
            <p className="font-semibold">{t("tutorEmptyTitle")}</p>
            <p className="mt-1 max-w-sm text-sm text-slate-600">{t("tutorEmptyBody")}</p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              {suggestions.map((s) => (
                <button key={s} type="button" onClick={() => ask(s)}
                  className="rounded-full border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 shadow-sm hover:border-brand-300 hover:bg-brand-50">
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}
        {msgs.map((m, i) => m.role === "user" ? (
          <div key={i} className="ml-auto max-w-[85%] animate-fade-in rounded-2xl rounded-br-md bg-brand-600 px-4 py-2.5 text-sm text-white shadow-sm">
            <p className="whitespace-pre-wrap">{m.text}</p>
          </div>
        ) : (
          <div key={i} className="flex animate-fade-in gap-2">
            <span className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-100 text-brand-700"><SparklesIcon size={16} /></span>
            <div className="max-w-[85%] rounded-2xl rounded-tl-md border border-slate-200 bg-white px-4 py-3 text-sm shadow-sm">
              <p className="whitespace-pre-wrap leading-relaxed text-slate-800">{m.text}</p>
              <div className="mt-3 space-y-2">
                <Badge tone={m.grounded ? "green" : "amber"}>{m.grounded ? t("fromMaterials") : t("generalGuidance")}</Badge>
                {m.exercise && (
                  <div className="rounded-xl border border-sky-100 bg-sky-50 p-3 text-sm text-sky-900">
                    <p className="mb-1 text-xs font-semibold uppercase tracking-wide">{t("practice")}</p>
                    <p className="whitespace-pre-wrap">{m.exercise}</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}
        {busy && (
          <div className="flex gap-2" role="status">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-100 text-brand-700"><SparklesIcon size={16} /></span>
            <div className="flex items-center gap-1 rounded-2xl rounded-tl-md border border-slate-200 bg-white px-4 py-3">
              <span className="sr-only">{t("thinking")}</span>
              {[0, 1, 2].map((d) => <span key={d} className="h-2 w-2 animate-dot-bounce rounded-full bg-brand-500" style={{ animationDelay: `${d * 0.16}s` }} />)}
            </div>
          </div>
        )}
        <div ref={bottom} />
      </div>

      <ErrorText msg={err} />
      <form onSubmit={(e) => { e.preventDefault(); ask(q); }}
        className="sticky bottom-[76px] z-10 -mx-4 bg-gradient-to-t from-slate-50 via-slate-50 to-slate-50/0 px-4 pb-2 pt-4 md:bottom-0">
        <div className="flex items-end gap-2 rounded-2xl border border-slate-300 bg-white p-2 shadow-sm focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-100">
          <Textarea ref={box} rows={1} value={q} aria-label={t("tutorPlaceholder")} placeholder={t("tutorPlaceholder")}
            className="max-h-40 resize-none !border-0 px-2 py-2 focus:!ring-0"
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); ask(q); } }} />
          <Button className="shrink-0 !px-3" disabled={!q.trim()} loading={busy} aria-label={t("ask")}><SendIcon size={18} /></Button>
        </div>
        <p className="mt-1 hidden text-center text-[11px] text-slate-500 sm:block">{t("sendHint")}</p>
      </form>
    </div>
  );
}
