"use client";
import { Suspense, useCallback, useEffect, useId, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { api, put, postStream, StreamUnavailableError } from "@/lib/api";
import { useT } from "@/lib/i18n";
import type { Course, TutorConversationDetail, TutorConversationSummary, TutorEvidence, TutorFeedback, TutorReply, TutorSource } from "@/lib/types";
import { ArrowRightIcon, BookIcon, ChatIcon, CheckIcon, ChevronDownIcon, ClipboardIcon, PlusIcon, SendIcon, SparklesIcon, StopIcon, ThumbDownIcon, ThumbUpIcon } from "@/components/icons";
import { Markdown } from "@/components/markdown-lazy";
import { Badge, Button, ErrorText, Select, Skeleton, Spinner, Textarea } from "@/components/ui";
import { useConfirm } from "@/components/confirm";
import { DEMO, DEMO_TUTOR_QUESTIONS } from "@/lib/demo";

interface Msg {
  role: "user" | "assistant"; text: string; grounded?: boolean; exercise?: string | null; sources?: TutorSource[];
  evidence?: TutorEvidence | null;
  /** The saved answer's id; answers without one (e.g. stopped) can't be rated. */
  id?: string | null; followUps?: string[]; helpful?: boolean | null; comment?: string | null;
  streaming?: boolean; stopped?: boolean;
}

const isStreaming = (m?: Msg) => m?.role === "assistant" && !!m.streaming;

export default function TutorPage() {
  return <Suspense fallback={null}><Tutor /></Suspense>;
}

function CopyAnswer({ text }: { text: string }) {
  const { t } = useT();
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);
  async function copy() {
    try { await navigator.clipboard.writeText(text); setCopied(true); } catch { /* clipboard unavailable: do nothing */ }
  }
  return (
    <button type="button" onClick={copy}
      className={`inline-flex min-h-[32px] items-center gap-1 rounded-lg px-2 text-xs font-medium transition active:scale-95 ${copied ? "text-brand-700" : "text-slate-500 hover:bg-slate-100 hover:text-slate-800"}`}>
      {copied ? <CheckIcon size={14} className="animate-pop" /> : <ClipboardIcon size={14} />}
      <span aria-live="polite">{copied ? t("answerCopied") : t("copyAnswer")}</span>
    </button>
  );
}

/**
 * The row under a finished answer: where it came from, helpful / not helpful buttons (saved answers
 * only) and copy. "Not helpful" opens an optional note on what was wrong, below the row.
 */
function AnswerFooter({ badge, text, id, helpful, comment, onChange }: {
  badge: React.ReactNode; text: string; id?: string | null; helpful: boolean | null; comment: string | null; onChange: (f: TutorFeedback) => void;
}) {
  const { t } = useT();
  const [asking, setAsking] = useState(false);
  const [note, setNote] = useState(comment || "");
  const [status, setStatus] = useState<"" | "thanks" | "failed">("");

  async function rate(value: boolean | null, why: string | null = null) {
    if (!id) return;
    const before = { helpful, comment };
    onChange({ helpful: value, comment: why }); // show the choice straight away
    setStatus("");
    try {
      onChange(await put<TutorFeedback>(`/tutor/messages/${encodeURIComponent(id)}/feedback`, { helpful: value, comment: why }));
      // "Not helpful" thanks the learner once they send or skip the note.
      if (value === true || (value === false && why !== null)) setStatus("thanks");
    } catch {
      onChange(before);
      setStatus("failed");
    }
  }
  const btn = (active: boolean) => `inline-flex h-8 w-8 items-center justify-center rounded-lg transition active:scale-95 ${active ? "bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-200" : "text-slate-500 hover:bg-slate-100 hover:text-slate-800"}`;
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
        {badge}
        <div className="flex items-center gap-1">
          {id && (
            <div className="flex items-center" role="group" aria-label={t("rateAnswer")}>
              <button type="button" className={btn(helpful === true)} aria-pressed={helpful === true} aria-label={t("ratedHelpful")} title={t("ratedHelpful")}
                onClick={() => { setAsking(false); rate(helpful === true ? null : true); }}>
                <ThumbUpIcon size={15} />
              </button>
              <button type="button" className={btn(helpful === false)} aria-pressed={helpful === false} aria-label={t("ratedNotHelpful")} title={t("ratedNotHelpful")}
                onClick={() => { const undo = helpful === false; setAsking(!undo); rate(undo ? null : false); }}>
                <ThumbDownIcon size={15} />
              </button>
            </div>
          )}
          <CopyAnswer text={text} />
        </div>
      </div>
      {asking && id && (
        <form className="animate-fade-in space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5"
          onSubmit={(e) => { e.preventDefault(); setAsking(false); rate(false, note.trim() || null); }}>
          <label className="block text-xs font-medium text-slate-700" htmlFor={`feedback-${id}`}>{t("feedbackWhatWrong")}</label>
          <Textarea id={`feedback-${id}`} rows={2} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} className="text-sm" autoFocus />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => { setAsking(false); setStatus("thanks"); }}>{t("feedbackSkip")}</Button>
            <Button size="sm" disabled={!note.trim()}>{t("feedbackSend")}</Button>
          </div>
        </form>
      )}
      <p aria-live="polite" className={`text-right text-xs empty:hidden ${status === "failed" ? "text-red-700" : "text-slate-500"}`}>
        {status === "thanks" ? t("feedbackThanks") : status === "failed" ? t("feedbackFailed") : ""}
      </p>
    </div>
  );
}

// The evidence panel's code (and its strings) loads only when someone opens it.
const EvidenceView = dynamic(() => import("@/components/evidence-view"), {
  loading: () => <Skeleton className="h-24 w-full" />,
});

/** "How this answer was checked": the retrieval evidence behind an answer, on request. */
function EvidenceTrail({ evidence }: { evidence: TutorEvidence }) {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const panelId = useId();
  return (
    <div className="border-t border-slate-100 pt-2">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls={panelId}
        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-50">
        <ChevronDownIcon size={14} className={`transition-transform ${open ? "rotate-180" : ""}`} />{t("howChecked")}
      </button>
      {open && <div id={panelId} className="mt-2 animate-fade-in rounded-xl border border-slate-200 bg-slate-50/60 p-3"><EvidenceView evidence={evidence} /></div>}
    </div>
  );
}

function Sources({ sources }: { sources: TutorSource[] }) {
  const { t } = useT();
  if (!sources.length) return null;
  return (
    <div className="space-y-1.5">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t("sources")}</p>
      <ol className="space-y-1.5">
        {sources.map((s, i) => (
          <li key={s.chunk_id}>
            <details className="group rounded-xl border border-slate-200 bg-slate-50 text-xs">
              <summary className="flex cursor-pointer items-center gap-2 rounded-xl px-2.5 py-2 hover:bg-slate-100">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-100 text-[10px] font-bold text-brand-800">{i + 1}</span>
                <span className="min-w-0 flex-1">
                  <span className="font-medium text-slate-800">{s.material_title}</span>
                  {s.page_number !== null && <span className="text-slate-500"> · {t("sourcePage").replace("{page}", String(s.page_number))}</span>}
                  {s.course_title && <span className="block truncate text-slate-500">{s.course_title}</span>}
                </span>
                <ChevronDownIcon size={14} className="shrink-0 text-slate-400 transition-transform group-open:rotate-180" />
              </summary>
              <blockquote className="mx-2.5 mb-2.5 border-l-2 border-brand-300 pl-2.5 leading-relaxed text-slate-700">{s.excerpt}</blockquote>
            </details>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Tutor() {
  const { t, lang } = useT();
  const confirm = useConfirm();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const urlConv = params.get("c");

  const [courses, setCourses] = useState<Course[]>([]);
  const [courseId, setCourseId] = useState("");
  const [convId, setConvId] = useState<string | null>(null);
  const [convCourse, setConvCourse] = useState<{ id: string; title: string } | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [history, setHistory] = useState<TutorConversationSummary[] | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [loadingConv, setLoadingConv] = useState(false);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const bottom = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const drawer = useRef<HTMLDivElement>(null);
  const stopper = useRef<AbortController | null>(null);
  /** Bumped when the learner switches conversation, so a reply still arriving for the old one is ignored. */
  const chatGen = useRef(0);

  const loadHistory = useCallback(() =>
    api<TutorConversationSummary[]>("/tutor/conversations").then(setHistory).catch(() => setHistory([])), []);

  useEffect(() => {
    api<Course[]>("/courses").then((c) => setCourses(c.filter((x) => x.enrolled))).catch(() => {});
    loadHistory();
  }, [loadHistory]);

  // Open the conversation named in the URL, so a refresh or shared link restores it.
  useEffect(() => {
    if (!urlConv || urlConv === convId) return;
    let cancelled = false;
    setLoadingConv(true); setErr("");
    api<TutorConversationDetail>(`/tutor/conversations/${encodeURIComponent(urlConv)}`)
      .then((d) => {
        if (cancelled) return;
        setConvId(d.id);
        setCourseId(d.course_id || "");
        setConvCourse(d.course_id ? { id: d.course_id, title: d.course_title || "" } : null);
        setMsgs(d.messages.map((m) => ({ role: m.role, text: m.content, grounded: m.grounded, exercise: m.practice_exercise, sources: m.sources,
          evidence: m.evidence ?? null, id: m.role === "assistant" ? m.id : null, followUps: m.follow_ups || [], helpful: m.helpful ?? null, comment: m.feedback_comment ?? null })));
      })
      .catch(() => { if (!cancelled) { setErr(t("chatNotFound")); router.replace(pathname, { scroll: false }); } })
      .finally(() => { if (!cancelled) setLoadingConv(false); });
    return () => { cancelled = true; };
  }, [urlConv, convId, pathname, router, t]);

  const streaming = isStreaming(msgs[msgs.length - 1]);
  useEffect(() => {
    // While an answer is being written, follow it only if the learner hasn't scrolled up to read.
    if (streaming && window.innerHeight + window.scrollY < document.documentElement.scrollHeight - 240) return;
    bottom.current?.scrollIntoView({ behavior: streaming ? "auto" : "smooth", block: "end" });
  }, [msgs, busy, streaming]);
  // Grow the composer with its content, up to a limit.
  useEffect(() => {
    const el = box.current; if (!el) return;
    el.style.height = "auto"; el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [q]);
  useEffect(() => {
    if (!historyOpen) return;
    // Modal drawer: move focus in, keep Tab inside, close on Escape, and return focus afterwards.
    const opener = document.activeElement as HTMLElement | null;
    const panel = drawer.current;
    panel?.querySelector<HTMLElement>("button")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setHistoryOpen(false); return; }
      if (e.key !== "Tab" || !panel) return;
      const items = Array.from(panel.querySelectorAll<HTMLElement>("button, a[href], input, select, textarea")).filter((el) => !el.hasAttribute("disabled"));
      if (!items.length) return;
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); opener?.focus?.(); };
  }, [historyOpen]);

  async function ask(question: string) {
    question = question.trim(); if (!question || busy) return;
    setQ(""); setErr(""); setBusy(true);
    setMsgs((m) => [...m, { role: "user", text: question }]);
    const body = { question, course_id: courseId || null, conversation_id: convId };
    const result: { reply?: TutorReply } = {};
    const controller = new AbortController();
    stopper.current = controller;
    const gen = chatGen.current;
    const current = () => gen === chatGen.current;
    let written = "";
    try {
      try {
        // Show the answer as it is written; the final event carries the saved reply.
        await postStream("/ai/tutor/stream", body, (event, data) => {
          if (event === "delta") {
            written += data.text;
            if (!current()) return;
            setMsgs((m) => isStreaming(m[m.length - 1])
              ? [...m.slice(0, -1), { ...m[m.length - 1], text: m[m.length - 1].text + data.text }]
              : [...m, { role: "assistant", text: data.text, streaming: true }]);
          } else if (event === "done") {
            result.reply = data;
          } else if (event === "error") {
            throw new Error(data?.detail || t("tutorStreamIncomplete"));
          }
        }, controller.signal);
      } catch (e) {
        if (result.reply) { /* stopped just after the answer was saved: keep it */ }
        else if (!(e instanceof StreamUnavailableError)) throw e;
        else result.reply = await api<TutorReply>("/ai/tutor", { method: "POST", body: JSON.stringify(body), signal: controller.signal }); // server without streaming
      }
      const r = result.reply;
      if (!r) throw new Error(t("tutorStreamIncomplete"));
      if (!current()) { loadHistory(); return; } // saved, but the learner has moved on
      const reply: Msg = { role: "assistant", text: r.answer, grounded: r.grounded, exercise: r.practice_exercise, sources: r.sources,
        evidence: r.evidence ?? null, id: r.message_id, followUps: r.follow_ups || [], helpful: null, comment: null };
      setMsgs((m) => isStreaming(m[m.length - 1]) ? [...m.slice(0, -1), reply] : [...m, reply]);
      if (r.conversation_id && r.conversation_id !== convId) {
        setConvId(r.conversation_id);
        router.replace(`${pathname}?c=${encodeURIComponent(r.conversation_id)}`, { scroll: false });
      }
      loadHistory();
    } catch (e: any) {
      if (!current()) { /* the learner moved on: nothing to undo here */ }
      else if (controller.signal.aborted && written.trim()) {
        // Stopped part-way: keep what was written so far, marked as not saved.
        setMsgs((m) => isStreaming(m[m.length - 1]) ? [...m.slice(0, -1), { ...m[m.length - 1], streaming: false, stopped: true }] : m);
      } else {
        if (!controller.signal.aborted) setErr(e.message);
        // Drop the unfinished answer and give the question back so the learner doesn't have to retype it.
        setMsgs((m) => (isStreaming(m[m.length - 1]) ? m.slice(0, -2) : m.slice(0, -1))); setQ(question);
      }
    }
    finally {
      if (stopper.current === controller) stopper.current = null;
      setBusy(false);
    }
    box.current?.focus();
  }
  const stop = () => stopper.current?.abort();
  const updateMsg = (index: number, changes: Partial<Msg>) => setMsgs((m) => m.map((x, i) => (i === index ? { ...x, ...changes } : x)));

  // Escape stops an answer that is being written.
  useEffect(() => {
    if (!busy) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && !historyOpen) stopper.current?.abort(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, historyOpen]);

  /** Leave the current conversation: stop any answer being written for it. */
  function leaveChat() { chatGen.current++; stopper.current?.abort(); }
  function reset() {
    leaveChat();
    setConvId(null); setConvCourse(null); setMsgs([]); setErr("");
    if (urlConv) router.replace(pathname, { scroll: false });
  }
  function newChat() { reset(); setHistoryOpen(false); box.current?.focus(); }
  function openConversation(id: string) {
    setHistoryOpen(false);
    if (id !== convId) leaveChat();
    if (id !== convId) router.replace(`${pathname}?c=${encodeURIComponent(id)}`, { scroll: false });
  }
  async function deleteConversation(id: string) {
    if (!(await confirm({ title: t("deleteChatConfirm"), destructive: true, confirmLabel: t("deleteChat") }))) return;
    try {
      await api(`/tutor/conversations/${encodeURIComponent(id)}`, { method: "DELETE" });
      setHistory((h) => (h || []).filter((c) => c.id !== id));
      if (id === convId) reset();
    } catch (e: any) { setErr(e.message); }
  }

  const dateFmt = new Intl.DateTimeFormat(lang === "sw" ? "sw" : "en", { day: "numeric", month: "short" });
  // In the offline demo, suggest the questions that have scripted replies.
  const suggestions = DEMO ? DEMO_TUTOR_QUESTIONS : [t("tutorSuggest1"), t("tutorSuggest2"), t("tutorSuggest3")];
  const scopeHasCourse = !courseId || courses.some((c) => c.id === courseId);

  const historyList = (
    <div className="flex h-full flex-col">
      <Button variant="outline" size="sm" className="mb-3 w-full" onClick={newChat}><PlusIcon size={16} />{t("newChat")}</Button>
      <p className="mb-2 hidden px-1 text-xs font-semibold uppercase tracking-wide text-slate-500 lg:block">{t("history")}</p>
      {history === null ? (
        <div className="space-y-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-12" />)}</div>
      ) : history.length === 0 ? (
        <p className="px-1 text-sm text-slate-500">{t("noHistory")}</p>
      ) : (
        <ul className="-mx-1 flex-1 space-y-0.5 overflow-y-auto">
          {history.map((c) => (
            <li key={c.id} className={`group flex items-start gap-1 rounded-xl ${c.id === convId ? "bg-brand-50" : "hover:bg-slate-100"}`}>
              <button type="button" onClick={() => openConversation(c.id)} aria-current={c.id === convId ? "true" : undefined}
                className="min-w-0 flex-1 rounded-xl px-2.5 py-2 text-left">
                <span className={`block truncate text-sm ${c.id === convId ? "font-semibold text-brand-800" : "font-medium text-slate-800"}`}>{c.title}</span>
                <span className="block truncate text-xs text-slate-500">
                  {dateFmt.format(new Date(c.last_message_at || c.created_at))}{c.course_title ? ` · ${c.course_title}` : ""}
                </span>
              </button>
              <button type="button" onClick={() => deleteConversation(c.id)} aria-label={`${t("deleteChat")}: ${c.title}`} title={t("deleteChat")}
                className="mr-1 mt-1.5 rounded-lg p-1.5 text-slate-400 opacity-100 hover:bg-white hover:text-red-600 md:opacity-0 md:focus:opacity-100 md:group-hover:opacity-100">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></svg>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );

  return (
    <div className="lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-6">
      <aside className="hidden lg:block">
        <div className="sticky top-20 max-h-[calc(100vh-6rem)]">{historyList}</div>
      </aside>

      {/* History drawer on small screens. */}
      {historyOpen && (
        <div ref={drawer} className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label={t("history")}>
          <div className="absolute inset-0 bg-slate-900/40" onClick={() => setHistoryOpen(false)} />
          <div className="absolute inset-y-0 left-0 flex w-[85%] max-w-xs animate-fade-in flex-col bg-white p-4 shadow-xl">
            <div className="mb-3 flex items-center justify-between">
              <span className="font-semibold">{t("history")}</span>
              <Button variant="ghost" size="sm" onClick={() => setHistoryOpen(false)}>{t("closePanel")}</Button>
            </div>
            <div className="min-h-0 flex-1">{historyList}</div>
          </div>
        </div>
      )}

      <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h1 className="font-display text-[28px] font-medium leading-tight text-slate-900 sm:text-[32px]">{t("tutor")}</h1>
          <div className="flex gap-2 lg:hidden">
            <Button variant="outline" size="sm" aria-haspopup="dialog" aria-expanded={historyOpen} onClick={() => setHistoryOpen(true)}><ClipboardIcon size={16} />{t("history")}</Button>
            {msgs.length > 0 && <Button variant="outline" size="sm" onClick={newChat} aria-label={t("newChat")}><PlusIcon size={16} /></Button>}
          </div>
        </div>
        <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-1 pl-3 shadow-card">
          <BookIcon size={18} className="shrink-0 text-slate-500" />
          <span className="sr-only">{t("tutorScope")}</span>
          <Select className="!border-0 focus:!ring-0" value={courseId} onChange={(e) => { setCourseId(e.target.value); reset(); }}>
            <option value="">{t("allEnrolledMaterials")}</option>
            {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
            {!scopeHasCourse && convCourse && <option value={convCourse.id}>{convCourse.title}</option>}
          </Select>
        </label>
        {courses.length === 0 && <p className="text-xs text-slate-600">{t("noEnrolledCourses")}</p>}

        {/* aria-busy keeps screen readers from reading each fragment of an answer as it streams in. */}
        <div className="min-h-[40vh] space-y-4" aria-live="polite" aria-busy={streaming}>
          {loadingConv && <div className="flex justify-center py-10 text-brand-600"><Spinner className="h-6 w-6" /></div>}
          {!loadingConv && msgs.length === 0 && !busy && (
            <div className="flex flex-col items-center py-8 text-center">
              <span className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-700"><ChatIcon size={28} /></span>
              <p className="font-semibold">{t("tutorEmptyTitle")}</p>
              <p className="mt-1 max-w-sm text-sm text-slate-600">{t("tutorEmptyBody")}</p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                {suggestions.map((s) => (
                  <button key={s} type="button" onClick={() => ask(s)}
                    className="rounded-full border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 shadow-card transition hover:-translate-y-0.5 hover:border-brand-300 hover:bg-brand-50 active:scale-95">
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}
          {!loadingConv && msgs.map((m, i) => m.role === "user" ? (
            <div key={i} className="ml-auto max-w-[85%] animate-fade-in rounded-2xl rounded-br-md bg-brand-700 px-4 py-2.5 text-sm text-white shadow-card">
              <p className="whitespace-pre-wrap">{m.text}</p>
            </div>
          ) : (
            <div key={i} className="flex animate-fade-in gap-2">
              <span className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-100 text-brand-700"><SparklesIcon size={16} /></span>
              <div className="min-w-0 max-w-[85%] space-y-3 rounded-2xl rounded-tl-md border border-slate-200 bg-white px-4 py-3 shadow-card">
                <Markdown variant="chat">{m.text}</Markdown>
                {m.streaming ? (
                  <p className="flex items-center gap-1.5 text-xs text-slate-500" data-testid="tutor-writing">
                    <span className="h-3.5 w-1.5 animate-pulse rounded-sm bg-brand-500" aria-hidden="true" />{t("tutorWriting")}
                  </p>
                ) : m.stopped ? (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="flex items-center gap-1.5 text-xs text-slate-500"><StopIcon size={13} />{t("answerStopped")}</p>
                    <CopyAnswer text={m.text} />
                  </div>
                ) : (<>
                  <AnswerFooter badge={<Badge tone={m.grounded ? "green" : "amber"}>{m.grounded ? t("fromMaterials") : t("generalGuidance")}</Badge>}
                    text={m.text} id={m.id} helpful={m.helpful ?? null} comment={m.comment ?? null}
                    onChange={(f) => updateMsg(i, { helpful: f.helpful, comment: f.comment })} />
                  {m.exercise && (
                    <div className="rounded-xl border border-sky-100 bg-sky-50 p-3 text-sky-900">
                      <p className="mb-1 text-xs font-semibold uppercase tracking-wide">{t("practice")}</p>
                      <Markdown variant="chat" className="!text-sky-900">{m.exercise}</Markdown>
                    </div>
                  )}
                  <Sources sources={m.sources || []} />
                  {m.evidence && <EvidenceTrail evidence={m.evidence} />}
                </>)}
                {/* Suggested next questions, under the latest answer only. */}
                {i === msgs.length - 1 && !busy && !m.streaming && !m.stopped && !!m.followUps?.length && (
                  <div className="border-t border-slate-100 pt-3">
                    <p id={`next-${i}`} className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">{t("suggestedQuestions")}</p>
                    <ul aria-labelledby={`next-${i}`} className="flex flex-col items-start gap-1.5">
                      {m.followUps.map((f) => (
                        <li key={f}>
                          <button type="button" onClick={() => ask(f)}
                            className="group inline-flex min-h-[36px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-left text-sm text-slate-700 transition hover:border-brand-300 hover:bg-brand-50 active:scale-[0.98]">
                            <span>{f}</span><ArrowRightIcon size={14} className="shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-brand-700" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          ))}
          {busy && !streaming && (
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
          className="sticky bottom-[64px] z-10 -mx-4 bg-gradient-to-t from-paper via-paper to-paper/0 px-4 pb-2 pt-4 sm:-mx-6 sm:px-6 lg:bottom-0">
          <div className="flex items-end gap-2 rounded-2xl border border-slate-300 bg-white p-2 shadow-card focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-100">
            <Textarea ref={box} rows={1} value={q} aria-label={t("tutorPlaceholder")} placeholder={t("tutorPlaceholder")}
              className="max-h-40 resize-none !border-0 px-2 py-2 focus:!ring-0"
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); ask(q); } }} />
            {busy
              ? <Button type="button" variant="outline" className="shrink-0 !px-3" onClick={stop} aria-label={t("stopAnswer")} title={t("stopAnswer")}><StopIcon size={18} /></Button>
              : <Button className="shrink-0 !px-3" disabled={!q.trim() || loadingConv} aria-label={t("ask")}><SendIcon size={18} /></Button>}
          </div>
          <p className="mt-1 hidden text-center text-[11px] text-slate-500 sm:block">{busy ? t("stopHint") : t("sendHint")}</p>
        </form>
      </div>
    </div>
  );
}
