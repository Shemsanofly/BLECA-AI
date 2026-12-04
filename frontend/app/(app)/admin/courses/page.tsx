"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, patch, post, put } from "@/lib/api";
import { useMe } from "@/lib/me";
import { useT } from "@/lib/i18n";
import type { TranslationKey } from "@/lib/i18n";
import type { CourseLesson, CourseModule, ManagedCourse } from "@/lib/types";
import { Badge, BackLink, Button, buttonClass, Card, EmptyState, Field, Input, Label, PageHeader, ProgressBar, Select, Skeleton, Spinner, Textarea, Toast } from "@/components/ui";
import { AlertIcon, BookIcon, ChartIcon, CheckIcon, ChevronDownIcon, EyeIcon, ClipboardIcon, InfoIcon, LayersIcon, LockIcon, PlusIcon, SearchIcon, SettingsIcon, TrashIcon, XIcon } from "@/components/icons";
import { CourseCover } from "@/components/course-cover";
import { MarkdownEditor } from "@/components/markdown-editor";
import { useConfirm } from "@/components/confirm";
import { useAutosave, type AutosaveItem, type ItemSaveState } from "@/lib/autosave";

type LessonDraft = { title: string; content: string };
type QuizOption = { id: string; text: string };
type QuizQuestionDraft = { type: "mcq" | "multi"; prompt: string; options: QuizOption[]; correct_answer: string | string[]; points: number };
type QuizDraft = { title: string; pass_mark: number; questions: QuizQuestionDraft[] };
type CourseFields = Pick<ManagedCourse, "title" | "description" | "level" | "language">;
type StatusFilter = "all" | ManagedCourse["status"];

/**
 * Unsaved edits, kept apart from server data so saving or reloading one item never discards
 * another's edits. Each edit is a new object on every change, which autosave uses to tell
 * whether the value it saved is still the latest.
 */
type Edits = {
  course?: Partial<CourseFields>;
  modules: Record<string, { title: string }>;
  lessons: Record<string, { title?: string; content?: string }>;
};
const noEdits = (): Edits => ({ modules: {}, lessons: {} });

function blankQuiz(): QuizDraft {
  return { title: "", pass_mark: 70, questions: [{
    type: "mcq", prompt: "", points: 1,
    options: [{ id: "a", text: "" }, { id: "b", text: "" }, { id: "c", text: "" }, { id: "d", text: "" }],
    correct_answer: "a",
  }] };
}

const MIN_OPTIONS = 2;
const MAX_OPTIONS = 12; // the server accepts 2–12 options per question
/** The first unused id from a, b, c… so new options read naturally in the saved quiz. */
function nextOptionId(options: QuizOption[]): string {
  const used = new Set(options.map((o) => o.id));
  for (const id of "abcdefghijklmnopqrstuvwxyz") if (!used.has(id)) return id;
  return `option-${Date.now()}`;
}
/** A multi-select question needs at least one correct option before it can be saved. */
const missingCorrect = (q: QuizQuestionDraft) => q.type === "multi" && (!Array.isArray(q.correct_answer) || q.correct_answer.length === 0);

const statusTone = (s: string) => (s === "published" ? "green" : s === "draft" ? "amber" : "slate");
const lessonTotal = (c: Pick<ManagedCourse, "modules">) => (c.modules || []).reduce((n, m) => n + (m.lessons?.length || 0), 0);

/** The editor's four parts, in page order. Also drives the section tabs. */
const SECTIONS = ["course-details", "course-outline", "course-assessment", "course-materials"] as const;
type SectionId = typeof SECTIONS[number];

function move<T>(list: T[], index: number, delta: number): T[] {
  const next = [...list];
  const [item] = next.splice(index, 1);
  next.splice(index + delta, 0, item);
  return next;
}

/** Up / down / delete controls shared by modules and lessons. */
function ItemControls({ index, count, disabled, onMove, onDelete, deleteLabel }: {
  index: number; count: number; disabled: boolean; onMove: (delta: number) => void; onDelete: () => void; deleteLabel: string;
}) {
  const { t } = useT();
  const btn = "flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-900/5 hover:text-slate-900 disabled:opacity-30 disabled:hover:bg-transparent";
  return (
    <div className="flex shrink-0 items-center">
      <button type="button" className={btn} aria-label={t("moveUp")} title={t("moveUp")} disabled={disabled || index === 0} onClick={() => onMove(-1)}>
        <ChevronDownIcon size={18} className="rotate-180" />
      </button>
      <button type="button" className={btn} aria-label={t("moveDown")} title={t("moveDown")} disabled={disabled || index === count - 1} onClick={() => onMove(1)}>
        <ChevronDownIcon size={18} />
      </button>
      <button type="button" className={`${btn} hover:!bg-red-50 hover:!text-red-700`} aria-label={deleteLabel} title={deleteLabel} disabled={disabled} onClick={onDelete}>
        <TrashIcon size={16} />
      </button>
    </div>
  );
}

/** One item's autosave state. `compact` shows only the dot on phones, where the row is narrow. */
function SaveBadge({ state, compact = false }: { state: ItemSaveState | null; compact?: boolean }) {
  const { t } = useT();
  if (!state) return null;
  const text = compact ? "max-sm:sr-only" : "";
  if (state === "saving" || state === "pending") {
    return <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-slate-500"><Spinner className="h-3 w-3" /><span className={text}>{t("savingNow")}</span></span>;
  }
  const failed = state === "error";
  return <Badge tone={failed ? "red" : "amber"} className={compact ? "max-sm:gap-0 max-sm:px-1.5 max-sm:py-1.5" : ""}><span className={text}>{failed ? t("saveFailed") : t("notSavedYet")}</span></Badge>;
}

/** Why an item isn't saved: a field to fix, or a failed save with a retry button. */
function SaveNote({ problem, error, onRetry, className = "" }: { problem?: string | null; error?: string; onRetry: () => void; className?: string }) {
  const { t } = useT();
  if (!problem && !error) return null;
  return (
    <p className={`flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs leading-relaxed ${error ? "text-red-700" : "text-sun-800"} ${className}`}>
      <AlertIcon size={14} className="shrink-0" />
      <span><strong className="font-semibold">{error ? t("saveFailed") : t("notSavedYet")}.</strong> {error || problem}</span>
      {error && <button type="button" onClick={onRetry} className="rounded font-semibold underline underline-offset-2 hover:text-red-800">{t("retrySave")}</button>}
    </p>
  );
}

/** The editor-wide autosave status, kept in the sticky section bar so it's always in view. */
function SaveStatus({ saving, problems, errors, savedAt, onRetry, onFix }: {
  saving: boolean; problems: number; errors: number; savedAt: number | null; onRetry: () => void; onFix: () => void;
}) {
  const { t } = useT();
  const pill = "inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium";
  let body: React.ReactNode;
  if (errors) {
    body = <button type="button" onClick={onRetry} className={`${pill} bg-red-50 text-red-800 ring-1 ring-inset ring-red-200 hover:bg-red-100`}>
      <AlertIcon size={14} /><span className="max-sm:sr-only lg:max-xl:sr-only">{t("saveFailed")} · </span>{t("retrySave")}
    </button>;
  } else if (problems) {
    const text = problems === 1 ? t("cantSaveOne") : t("cantSaveMany").replace("{count}", String(problems));
    body = <button type="button" onClick={onFix} title={text} className={`${pill} bg-sun-50 text-sun-900 ring-1 ring-inset ring-sun-200 hover:bg-sun-100`}>
      <AlertIcon size={14} /><span className="max-sm:sr-only lg:max-xl:sr-only">{text}</span>
    </button>;
  } else if (saving) {
    body = <span className={`${pill} text-slate-600`}><Spinner className="h-3.5 w-3.5" /><span className="max-sm:sr-only lg:max-xl:sr-only">{t("savingNow")}</span></span>;
  } else {
    const text = savedAt ? t("allSaved") : t("autosaveOn");
    body = <span className={`${pill} text-slate-600`} title={text}><CheckIcon size={14} className="text-brand-600" /><span className="max-sm:sr-only lg:max-xl:sr-only">{text}</span></span>;
  }
  return (
    <>
      {body}
      {/* Only failures are announced, so screen readers aren't interrupted while typing. */}
      <span role="status" className="sr-only">{errors ? t("saveFailed") : ""}</span>
    </>
  );
}

/** One of the editor's white panels, with an icon, a heading and an optional summary line. */
function Panel({ id, icon, title, meta, aside, children, footer }: {
  id: SectionId; icon: React.ReactNode; title: React.ReactNode; meta?: React.ReactNode; aside?: React.ReactNode;
  children: React.ReactNode; footer?: React.ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-32 rounded-xl border border-slate-200 bg-white shadow-card sm:scroll-mt-36">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-3.5 sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-100" aria-hidden="true">{icon}</span>
          <div className="min-w-0">
            <h2 id={`${id}-title`} className="text-[15px] font-semibold tracking-[-0.01em] text-slate-900">{title}</h2>
            {meta && <p className="text-xs text-slate-500">{meta}</p>}
          </div>
        </div>
        {aside}
      </div>
      <div className="p-4 sm:p-5">{children}</div>
      {footer && <div className="flex flex-wrap items-center justify-end gap-2 rounded-b-xl border-t border-slate-100 bg-slate-50/70 px-4 py-3 sm:px-5">{footer}</div>}
    </section>
  );
}

type Check = { key: string; ok: boolean; required: boolean; label: string; detail?: string; section: SectionId };

/** What a draft still needs before publishing. Required items mirror the server's rules. */
function PublishChecklist({ checks }: { checks: Check[] }) {
  const { t } = useT();
  const [open, setOpen] = useState(() => checks.some((c) => !c.ok)); // starts collapsed once everything is done
  const done = checks.filter((c) => c.ok).length;
  const groups = [
    { title: t("checklistRequired"), items: checks.filter((c) => c.required) },
    { title: t("checklistRecommended"), items: checks.filter((c) => !c.required) },
  ];
  return (
    <section aria-labelledby="publish-checklist-title" className="rounded-xl border border-slate-200 bg-slate-50/60">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2.5 sm:px-4">
        <h3 id="publish-checklist-title" className="mr-auto">
          <button type="button" aria-expanded={open} aria-controls="publish-checklist-items" onClick={() => setOpen((o) => !o)}
            className="-mx-1 flex min-h-[36px] items-center gap-2 rounded-md px-1 text-sm font-semibold text-slate-900">
            <ChevronDownIcon size={16} className={`text-slate-500 transition-transform duration-200 ${open ? "" : "-rotate-90"}`} />
            {t("publishChecklist")}
          </button>
        </h3>
        <div className="flex items-center gap-3">
          <span className="text-xs font-medium tabular-nums text-slate-600">{t("checklistProgress").replace("{done}", String(done)).replace("{total}", String(checks.length))}</span>
          <ProgressBar value={done} max={checks.length} label={t("publishChecklist")} className="w-24" />
        </div>
      </div>
      {open && (
        <div id="publish-checklist-items" className="grid gap-4 border-t border-slate-200/80 px-3 py-3 sm:grid-cols-2 sm:px-4">
          {groups.map((g) => (
            <div key={g.title}>
              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">{g.title}</p>
              <ul className="space-y-1">
                {g.items.map((c) => (
                  <li key={c.key} className="flex items-start gap-2.5 rounded-lg py-1.5">
                    <span aria-hidden="true" className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${c.ok ? "bg-brand-600 text-white" : c.required ? "bg-red-100 text-red-700" : "bg-sun-100 text-sun-800"}`}>
                      {c.ok ? <CheckIcon size={12} /> : <AlertIcon size={13} />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className={`text-sm ${c.ok ? "text-slate-600" : "font-medium text-slate-900"}`}>
                        <span className="sr-only">{c.ok ? t("checkDone") : t("checkTodo")}: </span>{c.label}
                      </p>
                      {!c.ok && c.detail && <p className="mt-0.5 text-xs leading-relaxed text-slate-600">{c.detail}</p>}
                    </div>
                    {!c.ok && (
                      <a href={`#${c.section}`} className="-my-1 inline-flex min-h-[28px] shrink-0 items-center rounded-md px-2 text-xs font-semibold text-brand-700 underline-offset-2 hover:bg-brand-50 hover:underline">
                        {t("checkFix")}<span className="sr-only">: {c.label}</span>
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export default function CourseManagementPage() {
  const me = useMe();
  const { t } = useT();
  const confirm = useConfirm();
  const router = useRouter();
  const isAdmin = me.roles.includes("admin");
  const isStaff = isAdmin || me.roles.includes("instructor");
  const [courses, setCourses] = useState<ManagedCourse[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [course, setCourse] = useState<ManagedCourse | null>(null);
  const [edits, setEdits] = useState<Edits>(noEdits);
  const [showCreate, setShowCreate] = useState(false);
  const [createTitle, setCreateTitle] = useState("");
  const [createDescription, setCreateDescription] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [moduleTitle, setModuleTitle] = useState("");
  const [lessonDrafts, setLessonDrafts] = useState<Record<string, LessonDraft>>({});
  const [quizDraft, setQuizDraft] = useState<QuizDraft>(blankQuiz);
  const [quizDirty, setQuizDirty] = useState(false);
  const [quizSaved, setQuizSaved] = useState(false);
  const [materialName, setMaterialName] = useState("");
  const [materialFile, setMaterialFile] = useState<File | null>(null);
  const [busy, setBusy] = useState<Set<string>>(new Set());
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [activeSection, setActiveSection] = useState<SectionId>("course-details");
  const loadSeq = useRef(0);
  /** The open course and assessment draft, read by saves that finish after the page has moved on. */
  const openId = useRef<string | null>(null);
  const quizRef = useRef<QuizDraft>(quizDraft);
  const workspaceRef = useRef<HTMLDivElement>(null);
  const clearMessage = useCallback(() => setMessage(""), []);
  const clearError = useCallback(() => setError(""), []);

  const loadCourses = useCallback(async () => {
    try { setCourses(await api<ManagedCourse[]>("/admin/courses")); }
    catch (e: any) { setError(e.message); }
    finally { setLoaded(true); }
  }, []);

  /** Reload one course. Only the most recent request is applied, so a slow response can't show stale data. */
  const reloadCourse = useCallback(async (id: string) => {
    const seq = ++loadSeq.current;
    const result = await api<ManagedCourse>(`/admin/courses/${encodeURIComponent(id)}`);
    if (seq === loadSeq.current) setCourse(result);
  }, []);

  const openCourse = useCallback(async (id: string) => {
    const seq = ++loadSeq.current;
    const [result, quiz] = await Promise.all([
      api<ManagedCourse>(`/admin/courses/${encodeURIComponent(id)}`),
      api<any>(`/admin/courses/${encodeURIComponent(id)}/assessment`),
    ]);
    if (seq !== loadSeq.current) return;
    openId.current = result.id;
    setCourse(result);
    // Keep the open course in the address, so reloading or coming back from the preview reopens it.
    window.history.replaceState(window.history.state, "", `/admin/courses?course=${encodeURIComponent(id)}`);
    setEdits(noEdits()); setLessonDrafts({}); setModuleTitle(""); setQuizDirty(false);
    setActiveSection("course-details");
    setQuizSaved(!!quiz);
    const draft: QuizDraft = quiz ? {
      title: quiz.title, pass_mark: Number(quiz.pass_mark),
      questions: quiz.questions.map((q: any) => ({
        type: q.type, prompt: q.prompt, options: q.options,
        correct_answer: q.correct_answer, points: Number(q.points),
      })),
    } : blankQuiz();
    quizRef.current = draft;
    setQuizDraft(draft);
  }, []);

  useEffect(() => { if (isStaff) loadCourses(); }, [isStaff, loadCourses]);
  // Open the course named in the address (?course=…) once, e.g. when coming back from the preview.
  const deepLinked = useRef(false);
  useEffect(() => {
    if (!isStaff || deepLinked.current) return;
    deepLinked.current = true;
    const wanted = new URLSearchParams(window.location.search).get("course");
    if (wanted) openCourse(wanted).catch((e) => setError(e.message || t("courseLoadError")));
  }, [isStaff, openCourse, t]);

  // Indexing runs in the background on the server. While any material is
  // processing, refresh just the materials list so other unsaved edits stay intact.
  const courseId = course?.id;
  const indexing = !!course?.learning_materials.some((m) => m.ingest_status === "processing");
  useEffect(() => {
    if (!courseId || !indexing) return;
    const timer = setInterval(async () => {
      try {
        const fresh = await api<ManagedCourse>(`/admin/courses/${encodeURIComponent(courseId)}`);
        setCourse((current) => current && current.id === fresh.id
          ? { ...current, learning_materials: fresh.learning_materials } : current);
      } catch {
        // Keep polling; a transient network error should not stop the status updates.
      }
    }, 4000);
    return () => clearInterval(timer);
  }, [courseId, indexing]);

  // Highlight the section tab for the part of the editor being read.
  useEffect(() => {
    if (!courseId || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver((entries) => {
      const top = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (top) setActiveSection(top.target.id as SectionId);
    }, { rootMargin: "-150px 0px -55% 0px" });
    SECTIONS.forEach((s) => { const el = document.getElementById(s); if (el) io.observe(el); });
    return () => io.disconnect();
  }, [courseId]);

  /** Run an action, showing a spinner only on the control identified by `key`. */
  async function act(key: string, fn: () => Promise<void>, success?: TranslationKey) {
    setBusy((b) => new Set(b).add(key)); setError("");
    try {
      await fn();
      if (success) setMessage(t(success));
      return true;
    } catch (e: any) {
      setError(e.message || t("somethingWrong"));
      return false;
    } finally {
      setBusy((b) => { const n = new Set(b); n.delete(key); return n; });
    }
  }
  const isBusy = (key: string) => busy.has(key);
  // Structural changes (add, delete, reorder, status) run one at a time.
  const structureBusy = Array.from(busy).some((k) => k.startsWith("structure"));

  async function selectCourse(id: string) {
    if (id === course?.id) return;
    if (!(await readyToLeave())) return;
    const ok = await act(`open:${id}`, () => openCourse(id));
    // On narrow screens the editor sits below the list: bring it into view.
    if (ok && window.matchMedia("(max-width: 1023px)").matches) {
      const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      workspaceRef.current?.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "start" });
    }
  }

  async function createCourse(e: React.FormEvent) {
    e.preventDefault();
    if (!(await readyToLeave())) return;
    await act("structure:create", async () => {
      const created = await post<{ id: string }>("/admin/courses", {
        title: createTitle, description: createDescription, level: "beginner", language: "en",
      });
      setCreateTitle(""); setCreateDescription(""); setShowCreate(false);
      await Promise.all([loadCourses(), openCourse(created.id)]);
    }, "courseCreated");
  }

  const focusCreateTitle = () => document.getElementById("create-course-title")?.focus();
  function toggleCreate() {
    setShowCreate((open) => !open);
    requestAnimationFrame(() => focusCreateTitle());
  }

  const id = course?.id || "";
  const base = `/admin/courses/${encodeURIComponent(id)}`;
  const editable = course?.status === "draft";
  const fields: CourseFields | null = course && {
    title: edits.course?.title ?? course.title,
    description: edits.course?.description ?? course.description,
    level: edits.course?.level ?? course.level,
    language: edits.course?.language ?? course.language,
  };
  const moduleTitleOf = (m: CourseModule) => edits.modules[m.id]?.title ?? m.title;
  const lessonOf = (l: CourseLesson) => ({ title: edits.lessons[l.id]?.title ?? l.title, content: edits.lessons[l.id]?.content ?? (l.content || "") });
  const clearModuleEdit = (mid: string) => setEdits((e) => { const modules = { ...e.modules }; delete modules[mid]; return { ...e, modules }; });
  const clearLessonEdit = (lid: string) => setEdits((e) => { const lessons = { ...e.lessons }; delete lessons[lid]; return { ...e, lessons }; });

  // --- Autosave: every edit is saved on its own once typing pauses. ---
  /** The first thing stopping the assessment from saving, mirroring the server's checks. */
  const quizProblem = (d: QuizDraft): string | null => {
    if (!d.title.trim()) return t("problemQuizTitle");
    if (!Number.isFinite(d.pass_mark) || d.pass_mark < 0 || d.pass_mark > 100) return t("problemPassMark");
    for (let i = 0; i < d.questions.length; i++) {
      const q = d.questions[i];
      const n = String(i + 1);
      if (!q.prompt.trim()) return t("problemPrompt").replace("{number}", n);
      if (q.options.some((o) => !o.text.trim())) return t("problemOptions").replace("{number}", n);
      if (missingCorrect(q)) return t("problemCorrect").replace("{number}", n);
      if (!(Number(q.points) > 0 && Number(q.points) <= 100)) return t("problemPoints").replace("{number}", n);
    }
    return null;
  };

  // Each save applies its change locally instead of reloading, so other unsaved edits stay put,
  // and clears the edit only if nothing was typed while it was being sent.
  const saveItems: AutosaveItem[] = [];
  if (course && fields && editable) {
    const courseId = course.id;
    const stillOpen = () => openId.current === courseId; // a save may finish after another course is opened
    if (edits.course) {
      const snap = edits.course;
      const body = { title: fields.title, description: fields.description || "", level: fields.level || "beginner", language: fields.language };
      saveItems.push({ key: "course", version: snap, problem: body.title.trim() ? null : t("problemCourseTitle"), save: async () => {
        await patch(base, body);
        if (!stillOpen()) return;
        setCourse((c) => c && { ...c, ...body });
        setCourses((list) => list.map((c) => (c.id === courseId ? { ...c, title: body.title } : c)));
        setEdits((e) => (e.course === snap ? { ...e, course: undefined } : e));
      } });
    }
    for (const m of course.modules) {
      const moduleEdit = edits.modules[m.id];
      if (moduleEdit) saveItems.push({ key: `module:${m.id}`, version: moduleEdit, problem: moduleEdit.title.trim() ? null : t("problemModuleTitle"), save: async () => {
        await patch(`${base}/modules/${m.id}`, { title: moduleEdit.title });
        if (!stillOpen()) return;
        setCourse((c) => c && { ...c, modules: c.modules.map((x) => (x.id === m.id ? { ...x, title: moduleEdit.title } : x)) });
        setEdits((e) => { if (e.modules[m.id] !== moduleEdit) return e; const modules = { ...e.modules }; delete modules[m.id]; return { ...e, modules }; });
      } });
      for (const l of m.lessons) {
        const lessonEdit = edits.lessons[l.id];
        if (!lessonEdit) continue;
        const values = lessonOf(l);
        saveItems.push({ key: `lesson:${l.id}`, version: lessonEdit, problem: values.title.trim() ? null : t("problemLessonTitle"), save: async () => {
          await patch(`${base}/modules/${m.id}/lessons/${l.id}`, values);
          if (!stillOpen()) return;
          setCourse((c) => c && { ...c, modules: c.modules.map((x) => (x.id === m.id
            ? { ...x, lessons: x.lessons.map((y) => (y.id === l.id ? { ...y, ...values } : y)) } : x)) });
          setEdits((e) => { if (e.lessons[l.id] !== lessonEdit) return e; const lessons = { ...e.lessons }; delete lessons[l.id]; return { ...e, lessons }; });
        } });
      }
    }
    if (quizDirty) {
      const snap = quizDraft;
      saveItems.push({ key: "quiz", version: snap, problem: quizProblem(snap), save: async () => {
        await put(`${base}/assessment`, { ...snap, questions: snap.questions.map((q) => ({ ...q, points: Number(q.points) })) });
        if (!stillOpen()) return;
        setQuizSaved(true);
        if (quizRef.current === snap) setQuizDirty(false);
      } });
    }
  }
  const autosave = useAutosave(saveItems);
  /** Change an edit and restart the autosave timer. */
  const edit = (fn: (e: Edits) => Edits) => { setEdits(fn); autosave.touch(); };
  const setCourseField = (changes: Partial<CourseFields>) => edit((e) => ({ ...e, course: { ...e.course, ...changes } }));

  // Text typed into "Add module" / "Add lesson" isn't saved until it's added.
  const draftsDirty = Object.values(lessonDrafts).some((d) => d.title.trim() || d.content.trim()) || !!moduleTitle.trim();
  const unsaved = autosave.unsaved || draftsDirty;

  /** Before leaving the course: save what can be saved, and ask only if something still isn't. */
  async function readyToLeave() {
    if ((await autosave.flush()) && !draftsDirty) return true;
    return confirm({ title: t("unsavedLeave"), destructive: true });
  }

  // Leaving the page: an in-app link saves first and asks only if something can't be saved;
  // closing the tab or reloading gets the browser's own warning.
  const flush = useRef(autosave.flush);
  flush.current = autosave.flush;
  useEffect(() => {
    if (!unsaved) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest("a");
      if (!a || a.target === "_blank" || a.hasAttribute("download") || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin) return;
      // Jumping to a section of this page doesn't leave it.
      if (url.hash && url.pathname === location.pathname && url.search === location.search) return;
      e.preventDefault(); e.stopPropagation();
      flush.current().then((saved) => {
        if ((saved && !draftsDirty) || window.confirm(t("unsavedLeave"))) router.push(url.pathname + url.search + url.hash);
      });
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("click", onClick, true);
    return () => { window.removeEventListener("beforeunload", onBeforeUnload); document.removeEventListener("click", onClick, true); };
  }, [unsaved, draftsDirty, t, router]);

  const sectionOf = (key: string): SectionId | null =>
    key === "course" ? "course-details" : key === "quiz" ? "course-assessment" : /^(module|lesson):/.test(key) ? "course-outline" : null;
  /** Sections with something that can't be saved as it is, or failed to save. */
  const sectionAttention: Record<SectionId, boolean> = { "course-details": false, "course-outline": draftsDirty, "course-assessment": false, "course-materials": false };
  for (const item of saveItems) {
    const state = autosave.state(item.key);
    const section = sectionOf(item.key);
    if (section && (state === "problem" || state === "error")) sectionAttention[section] = true;
  }
  const showFirstProblem = () => {
    const first = autosave.errors[0]?.key || autosave.problems[0]?.key;
    const section = first && sectionOf(first);
    if (section) document.getElementById(section)?.scrollIntoView({ block: "start" });
  };
  const itemNote = (key: string, className?: string) => (
    <SaveNote problem={autosave.state(key) === "problem" ? saveItems.find((i) => i.key === key)?.problem : null}
      error={autosave.error(key)} onRetry={() => autosave.retry()} className={className} />
  );

  // --- Publish checklist (judged on saved data, which is what gets published) ---
  const names = (list: string[]) => list.length > 3 ? `${list.slice(0, 3).join(", ")} +${list.length - 3}` : list.join(", ");
  const checks: Check[] = [];
  if (course) {
    const allLessons = course.modules.flatMap((m) => m.lessons);
    const emptyModules = course.modules.filter((m) => m.lessons.length === 0).map((m) => m.title);
    const emptyLessons = allLessons.filter((l) => !(l.content || "").trim()).map((l) => l.title);
    const pendingMaterials = course.learning_materials.filter((m) => !m.is_approved || m.ingest_status === "failed").map((m) => m.title);
    const unsavedSection = SECTIONS.find((s) => sectionAttention[s]) || saveItems.map((i) => sectionOf(i.key)).find((s) => s) || "course-details";
    checks.push(
      { key: "lesson", required: true, ok: allLessons.length > 0, label: t("checkHasLesson"), section: "course-outline" },
      { key: "content", required: true, ok: emptyLessons.length < allLessons.length, label: t("checkHasContent"), section: "course-outline" },
      { key: "assessment", required: true, ok: quizSaved, label: t("checkAssessment"), detail: t("checkAssessmentHelp"), section: "course-assessment" },
      { key: "saved", required: true, ok: !unsaved, label: t("checkSaved"), detail: t("checkSavedHelp"), section: unsavedSection },
      { key: "description", required: false, ok: !!(course.description || "").trim(), label: t("checkDescription"), detail: t("checkDescriptionHelp"), section: "course-details" },
      { key: "modules", required: false, ok: emptyModules.length === 0, label: t("checkModulesFilled"), detail: t("emptyIn").replace("{names}", names(emptyModules)), section: "course-outline" },
      { key: "lessons", required: false, ok: emptyLessons.length === 0, label: t("checkLessonsFilled"), detail: t("emptyIn").replace("{names}", names(emptyLessons)), section: "course-outline" },
      { key: "materials", required: false, ok: course.learning_materials.length > 0 && pendingMaterials.length === 0, label: t("checkMaterials"),
        detail: course.learning_materials.length === 0 ? t("checkMaterialsNone") : t("checkMaterialsPending").replace("{names}", names(pendingMaterials)), section: "course-materials" },
    );
  }
  const publishBlocked = checks.some((c) => c.required && !c.ok);

  // --- Structural changes reload the course afterwards. ---
  const addModule = (e: React.FormEvent) => {
    e.preventDefault();
    act("structure:addModule", async () => {
      await post(`${base}/modules`, { title: moduleTitle });
      setModuleTitle(""); await reloadCourse(id);
    }, "moduleAdded");
  };
  const addLesson = (e: React.FormEvent, mid: string) => {
    e.preventDefault();
    const draft = lessonDrafts[mid] || { title: "", content: "" };
    act(`structure:addLesson:${mid}`, async () => {
      await post(`${base}/modules/${mid}/lessons`, draft);
      setLessonDrafts((all) => { const n = { ...all }; delete n[mid]; return n; });
      await reloadCourse(id);
    }, "lessonAdded");
  };
  const moveModule = (index: number, delta: number) => course && act("structure:order", async () => {
    const modules = move(course.modules, index, delta);
    setCourse({ ...course, modules });
    try { await put(`${base}/modules/order`, { ids: modules.map((m) => m.id) }); }
    finally { await reloadCourse(id); }
  }, "orderSaved");
  const moveLesson = (m: CourseModule, index: number, delta: number) => course && act("structure:order", async () => {
    const lessons = move(m.lessons, index, delta);
    setCourse({ ...course, modules: course.modules.map((x) => (x.id === m.id ? { ...x, lessons } : x)) });
    try { await put(`${base}/modules/${m.id}/lessons/order`, { ids: lessons.map((l) => l.id) }); }
    finally { await reloadCourse(id); }
  }, "orderSaved");
  const deleteModule = async (m: CourseModule) => {
    if (!(await confirm({ title: t("deleteModuleConfirm").replace("{title}", moduleTitleOf(m)), destructive: true, confirmLabel: t("deleteModule") }))) return;
    act("structure:delete", async () => {
      await api(`${base}/modules/${m.id}`, { method: "DELETE" });
      clearModuleEdit(m.id); m.lessons.forEach((l) => clearLessonEdit(l.id));
      await reloadCourse(id);
    }, "moduleDeleted");
  };
  const deleteLesson = async (m: CourseModule, l: CourseLesson) => {
    if (!(await confirm({ title: t("deleteLessonConfirm").replace("{title}", lessonOf(l).title), destructive: true, confirmLabel: t("deleteLesson") }))) return;
    act("structure:delete", async () => {
      await api(`${base}/modules/${m.id}/lessons/${l.id}`, { method: "DELETE" });
      clearLessonEdit(l.id);
      await reloadCourse(id);
    }, "lessonDeleted");
  };
  const setStatus = async (action: "publish" | "archive" | "restore") => {
    const confirmKey = { publish: "publishConfirm", archive: "archiveConfirm", restore: null }[action] as TranslationKey | null;
    const warnings = action === "publish" ? checks.filter((c) => !c.required && !c.ok).length : 0;
    const body = warnings ? t("publishWithWarnings").replace("{count}", String(warnings)) : undefined;
    if (confirmKey && !(await confirm({ title: t(confirmKey), body, destructive: action === "archive" }))) return;
    const success = { publish: "coursePublished", archive: "courseArchived", restore: "courseRestored" }[action] as TranslationKey;
    act(`structure:${action}`, async () => {
      await post(`${base}/${action}`);
      await Promise.all([reloadCourse(id), loadCourses()]);
    }, success);
  };

  const uploadMaterial = (e: React.FormEvent) => {
    e.preventDefault();
    if (!materialFile) return;
    const form = e.target as HTMLFormElement;
    act("material:upload", async () => {
      const body = new FormData();
      body.set("title", materialName);
      body.set("file", materialFile);
      await api(`${base}/materials`, { method: "POST", body });
      setMaterialName(""); setMaterialFile(null);
      form.reset();
      await reloadCourse(id);
    }, "materialUploaded");
  };
  const approveMaterial = (materialId: string) => act(`material:${materialId}`, async () => {
    await post(`${base}/materials/${materialId}/approve-and-ingest`);
    await reloadCourse(id);
  }, "materialIndexed");

  const changeQuiz = (fn: (d: QuizDraft) => QuizDraft) => {
    const next = fn(quizRef.current);
    quizRef.current = next;
    setQuizDraft(next); setQuizDirty(true); autosave.touch();
  };
  /** Enter in a field saves straight away instead of submitting a form. */
  const saveNow = (e: React.FormEvent) => { e.preventDefault(); autosave.flush(); };
  const updateQuizQuestion = (index: number, changes: Partial<QuizQuestionDraft>) =>
    changeQuiz((d) => ({ ...d, questions: d.questions.map((q, i) => (i === index ? { ...q, ...changes } : q)) }));
  const addOption = (index: number) => changeQuiz((d) => ({ ...d, questions: d.questions.map((q, i) => (i === index && q.options.length < MAX_OPTIONS
    ? { ...q, options: [...q.options, { id: nextOptionId(q.options), text: "" }] } : q)) }));
  /** Remove an option. If it was the single correct answer, the first remaining option becomes correct. */
  const removeOption = (index: number, optionId: string) => changeQuiz((d) => ({ ...d, questions: d.questions.map((q, i) => {
    if (i !== index || q.options.length <= MIN_OPTIONS) return q;
    const options = q.options.filter((o) => o.id !== optionId);
    const correct_answer = Array.isArray(q.correct_answer)
      ? q.correct_answer.filter((x) => x !== optionId)
      : q.correct_answer === optionId ? options[0].id : q.correct_answer;
    return { ...q, options, correct_answer };
  }) }));

  // --- Labels ---
  const plural = (n: number, one: TranslationKey, many: TranslationKey) => (n === 1 ? t(one) : t(many).replace("{count}", String(n)));
  const courseSummary = (c: Pick<ManagedCourse, "modules">) =>
    `${plural(c.modules?.length || 0, "modulesOne", "modulesMany")} · ${plural(lessonTotal(c), "lessonsOne", "lessonsMany")}`;
  const totalPoints = Math.round(quizDraft.questions.reduce((n, q) => n + (Number(q.points) || 0), 0) * 10) / 10;

  const counts = { all: courses.length, draft: 0, published: 0, archived: 0 } as Record<StatusFilter, number>;
  courses.forEach((c) => { counts[c.status] += 1; });
  const needle = query.trim().toLowerCase();
  const visibleCourses = courses.filter((c) => (statusFilter === "all" || c.status === statusFilter) && (!needle || c.title.toLowerCase().includes(needle)));
  const createOpen = showCreate || (loaded && courses.length === 0);

  const sectionLabel: Record<SectionId, string> = {
    "course-details": t("courseDetails"), "course-outline": t("modules"),
    "course-assessment": t("tabAssessment"), "course-materials": t("tabMaterials"),
  };

  if (!isStaff) return <Card><p className="text-sm">{t("managerNotAuthorized")}</p></Card>;

  const statusNote = course && (course.status === "published" ? t("publishedReadOnly")
    : course.status === "archived" ? t("archivedHelp") : null);

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <BackLink href="/admin">{t("admin")}</BackLink>
        <PageHeader eyebrow={t("navManage")} title={t("courseManagement")} subtitle={t("courseManagementIntro")} />
      </div>
      {/* Floating notices stay visible on this long editing page. */}
      <Toast msg={message} onDone={clearMessage} />
      <Toast msg={error} onDone={clearError} tone="error" duration={8000} />

      <div className="grid items-start gap-6 lg:grid-cols-[17rem_minmax(0,1fr)]">
        {/* --- Course list --- */}
        <aside aria-labelledby="course-list-title" className="space-y-3 lg:sticky lg:top-24 lg:-m-1 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto lg:p-1">
          <div className="flex items-center justify-between gap-2">
            <h2 id="course-list-title" className="text-[15px] font-semibold tracking-[-0.01em] text-slate-900">
              {t("existingCourses")}
              {courses.length > 0 && <span className="ml-1.5 rounded-full bg-slate-200/70 px-1.5 py-0.5 text-xs font-medium tabular-nums text-slate-600">{courses.length}</span>}
            </h2>
            {courses.length > 0 && (
              <Button type="button" size="sm" variant={createOpen ? "ghost" : "outline"} aria-expanded={createOpen} aria-controls="create-course" onClick={toggleCreate}>
                {createOpen ? <XIcon size={15} /> : <PlusIcon size={15} />}{t("newCourse")}
              </Button>
            )}
          </div>

          {createOpen && (
            <form id="create-course" onSubmit={createCourse} className="animate-scale-in space-y-3 rounded-xl border border-brand-200 bg-white p-4 shadow-lift">
              <p className="flex items-center gap-2 text-sm font-semibold text-slate-900"><PlusIcon size={16} className="text-brand-700" />{t("createCourse")}</p>
              <Field label={t("courseTitle")}><Input id="create-course-title" required maxLength={160} value={createTitle} onChange={(e) => setCreateTitle(e.target.value)} /></Field>
              <Field label={t("courseDescription")}><Textarea rows={3} maxLength={4000} value={createDescription} onChange={(e) => setCreateDescription(e.target.value)} /></Field>
              <p className="text-xs leading-relaxed text-slate-500">{t("newCourseHelp")}</p>
              <Button className="w-full" loading={isBusy("structure:create")} disabled={!createTitle.trim()}>{t("createCourse")}</Button>
            </form>
          )}

          {courses.length > 5 && (
            <div className="relative">
              <SearchIcon size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <Input type="search" aria-label={t("searchCourses")} placeholder={t("searchCourses")} value={query} onChange={(e) => setQuery(e.target.value)} className="pl-9" />
            </div>
          )}
          {courses.length > 1 && (
            <div role="group" aria-label={t("filterByStatus")} className="flex flex-wrap gap-1">
              {(["all", "draft", "published", "archived"] as StatusFilter[]).filter((s) => s === "all" || counts[s] > 0).map((s) => (
                <button key={s} type="button" aria-pressed={statusFilter === s} onClick={() => setStatusFilter(s)}
                  className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-colors ${statusFilter === s ? "bg-ink text-white" : "bg-white text-slate-700 ring-1 ring-inset ring-slate-200 hover:bg-slate-50"}`}>
                  {s === "all" ? t("filterAll") : t(s)}
                  <span className={`tabular-nums ${statusFilter === s ? "text-white/70" : "text-slate-500"}`}>{counts[s]}</span>
                </button>
              ))}
            </div>
          )}

          {!loaded ? (
            <div className="space-y-2" aria-hidden="true">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-[68px] w-full" />)}</div>
          ) : courses.length === 0 ? null : visibleCourses.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-600">{t("noMatches")}</p>
          ) : (
            <ul className="space-y-1.5">
              {visibleCourses.map((item) => {
                const active = course?.id === item.id;
                return (
                  <li key={item.id}>
                    <button type="button" onClick={() => selectCourse(item.id)} aria-pressed={active}
                      className={`group relative flex w-full items-center gap-3 rounded-xl border p-2 pr-3 text-left transition-[background-color,border-color,box-shadow] duration-150 ${active ? "border-brand-300 bg-brand-50/70 shadow-card ring-1 ring-brand-300" : "border-transparent hover:border-slate-200 hover:bg-white hover:shadow-card"}`}>
                      <CourseCover title={item.title} size="sm" className="h-12 w-12 shrink-0 rounded-lg" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-slate-900">{item.title}</span>
                        <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                          <Badge tone={statusTone(item.status)}>{t(item.status)}</Badge>
                          <span className="truncate text-xs text-slate-500">{plural(item.modules?.length || 0, "modulesOne", "modulesMany")}</span>
                        </span>
                      </span>
                      {isBusy(`open:${item.id}`) && <Spinner className="h-4 w-4 shrink-0 text-brand-700" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>

        {/* --- Editor --- */}
        <div ref={workspaceRef} className="min-w-0 scroll-mt-20 space-y-5">
          {!course && (!loaded
            ? <div className="space-y-4" aria-hidden="true"><Skeleton className="h-48 w-full" /><Skeleton className="h-64 w-full" /></div>
            : courses.length > 0
              ? <EmptyState icon={<BookIcon size={26} />} title={t("selectCourse")} body={t("courseManagementIntro")} />
              : <EmptyState icon={<BookIcon size={26} />} title={t("noCoursesYet")} body={t("newCourseHelp")}
                  action={<Button type="button" onClick={() => focusCreateTitle()}><PlusIcon size={16} />{t("createCourse")}</Button>} />
          )}

          {course && fields && (
            <>
              {/* Course header */}
              <div key={course.id} className="animate-fade-in overflow-hidden rounded-xl border border-slate-200 bg-white shadow-card">
                <CourseCover title={course.title} className="h-24 sm:h-28" />
                <div className="space-y-4 p-4 sm:p-5">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone={statusTone(course.status)}>{t(course.status)}</Badge>
                        {!editable && <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500"><LockIcon size={13} />{t("readOnly")}</span>}
                      </div>
                      <h2 className="mt-2 font-display text-2xl font-medium leading-tight text-slate-900 text-balance sm:text-[28px]">{course.title}</h2>
                      <p className="mt-1.5 text-sm text-slate-500">
                        {courseSummary(course)} · {plural(quizDraft.questions.length, "questionsOne", "questionsMany")} · {t("materialsCount").replace("{count}", String(course.learning_materials.length))}
                      </p>
                    </div>
                    <div className="flex flex-col gap-1.5 sm:items-end">
                      <div className="flex flex-wrap gap-2">
                        {/* A new tab, so unsaved edits here stay open while you look. */}
                        <a href={`/admin/courses/${encodeURIComponent(course.id)}/preview`} target="_blank" rel="noopener" className={buttonClass("outline")}>
                          <EyeIcon size={16} />{t("previewAsLearner")}<span className="sr-only"> {t("opensInNewTab")}</span>
                        </a>
                        <Link href={`/admin/courses/${encodeURIComponent(course.id)}/analytics`} className={buttonClass("outline")}>
                          <ChartIcon size={16} />{t("analytics")}
                        </Link>
                        {isAdmin && <>
                        {course.status === "draft" && <Button type="button" loading={isBusy("structure:publish")} disabled={structureBusy || publishBlocked}
                          aria-describedby={publishBlocked ? "publish-blocked" : undefined} onClick={() => setStatus("publish")}><CheckIcon size={16} />{t("publishCourse")}</Button>}
                        {course.status === "archived" && <Button type="button" variant="outline" loading={isBusy("structure:restore")} disabled={structureBusy} onClick={() => setStatus("restore")}>{t("restoreCourse")}</Button>}
                        {course.status !== "archived" && <Button type="button" variant="danger" loading={isBusy("structure:archive")} disabled={structureBusy} onClick={() => setStatus("archive")}>{t("archiveCourse")}</Button>}
                        </>}
                      </div>
                      {isAdmin && course.status === "draft" && publishBlocked && <p id="publish-blocked" className="text-xs text-slate-600">{t("publishBlocked")}</p>}
                    </div>
                  </div>
                  {course.status === "draft" && <PublishChecklist checks={checks} />}
                  {statusNote && (
                    <p className="flex items-start gap-2.5 rounded-lg bg-slate-50 px-3 py-2.5 text-sm leading-relaxed text-slate-600 ring-1 ring-inset ring-slate-200/70">
                      <InfoIcon size={17} className="mt-0.5 shrink-0 text-slate-500" />{statusNote}
                    </p>
                  )}
                </div>
              </div>

              {/* Section tabs */}
              <nav aria-label={t("courseSections")} className="sticky top-14 z-10 -mx-1 flex items-center gap-2 bg-paper/85 px-1 py-2 backdrop-blur-md sm:top-16">
                <div className="min-w-0 flex-1 overflow-x-auto">
                <ul className="flex w-max gap-1 rounded-xl bg-slate-200/50 p-1">
                  {SECTIONS.map((s) => {
                    const current = activeSection === s;
                    return (
                      <li key={s}>
                        <a href={`#${s}`} aria-current={current ? "location" : undefined} onClick={() => setActiveSection(s)}
                          className={`relative inline-flex min-h-[36px] items-center gap-2 rounded-lg px-3 text-[13px] font-medium transition-[background-color,color,box-shadow] duration-150 ${current ? "bg-white text-slate-900 shadow-card" : "text-slate-600 hover:text-slate-900"}`}>
                          {sectionLabel[s]}
                          {sectionAttention[s] && <span className="h-1.5 w-1.5 rounded-full bg-sun-500" title={t("notSavedYet")}><span className="sr-only">{t("notSavedYet")}</span></span>}
                        </a>
                      </li>
                    );
                  })}
                </ul>
                </div>
                {editable && <SaveStatus saving={autosave.saving} problems={autosave.problems.length} errors={autosave.errors.length}
                  savedAt={autosave.savedAt} onRetry={() => autosave.retry()} onFix={showFirstProblem} />}
              </nav>

              {/* Details */}
              <form onSubmit={saveNow}>
                <Panel id="course-details" icon={<SettingsIcon size={18} />} title={t("courseDetails")} aside={<SaveBadge state={autosave.state("course")} />}>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label={t("courseTitle")} className="sm:col-span-2"><Input required disabled={!editable} maxLength={160} value={fields.title} onChange={(e) => setCourseField({ title: e.target.value })} /></Field>
                    <Field label={t("courseDescription")} className="sm:col-span-2"><Textarea disabled={!editable} rows={3} maxLength={4000} value={fields.description || ""} onChange={(e) => setCourseField({ description: e.target.value })} /></Field>
                    <Field label={t("courseLevel")}><Select disabled={!editable} value={fields.level || "beginner"} onChange={(e) => setCourseField({ level: e.target.value })}>
                      <option value="beginner">{t("beginner")}</option><option value="intermediate">{t("intermediate")}</option><option value="advanced">{t("advanced")}</option>
                    </Select></Field>
                    <Field label={t("courseLanguage")}><Select disabled={!editable} value={fields.language} onChange={(e) => setCourseField({ language: e.target.value as "en" | "sw" })}>
                      <option value="en">{t("english")}</option><option value="sw">{t("kiswahili")}</option>
                    </Select></Field>
                  </div>
                  {itemNote("course", "mt-3")}
                </Panel>
              </form>

              {/* Modules and lessons */}
              <Panel id="course-outline" icon={<LayersIcon size={18} />} title={t("modules")} meta={courseSummary(course)}>
                <div className="space-y-4">
                  {course.modules.length === 0 && (
                    <div className="rounded-xl border border-dashed border-slate-300 px-6 py-8 text-center">
                      <p className="font-medium text-slate-900">{t("noModulesYet")}</p>
                      {editable && <p className="mt-1 text-sm text-slate-600">{t("noModulesBody")}</p>}
                    </div>
                  )}
                  {course.modules.map((module, mi) => {
                    return (
                      <section key={module.id} aria-label={moduleTitleOf(module)} className="rounded-xl border border-slate-200 bg-white">
                        <div className="flex flex-wrap items-center gap-2 p-2.5 sm:p-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-ink font-display text-[15px] font-medium text-white" aria-hidden="true">{mi + 1}</span>
                          <Input aria-label={t("moduleName")} disabled={!editable} value={moduleTitleOf(module)} className="min-w-[10rem] flex-1 font-semibold"
                            maxLength={160} onChange={(e) => edit((x) => ({ ...x, modules: { ...x.modules, [module.id]: { title: e.target.value } } }))} />
                          {editable && (
                            <div className="ml-auto flex items-center gap-1">
                              <SaveBadge state={autosave.state(`module:${module.id}`)} compact />
                              <ItemControls index={mi} count={course.modules.length} disabled={structureBusy} deleteLabel={t("deleteModule")}
                                onMove={(d) => moveModule(mi, d)} onDelete={() => deleteModule(module)} />
                            </div>
                          )}
                        </div>
                        {itemNote(`module:${module.id}`, "-mt-1 px-3 pb-2")}

                        {/* Lessons hang off a dotted route, like the learner's course page. */}
                        <ol className="relative ml-[1.85rem] mr-2.5 space-y-2 border-l-2 border-dotted border-slate-300 pb-3 pl-4 sm:ml-[2.1rem] sm:mr-3">
                          {module.lessons.length === 0 && <li className="py-1.5 text-sm text-slate-500">{t("noLessonsInModule")}</li>}
                          {module.lessons.map((lesson, li) => {
                            const values = lessonOf(lesson);
                            const lessonState = autosave.state(`lesson:${lesson.id}`);
                            const lessonTint = lessonState === "error" ? "border-red-200 bg-red-50/30" : lessonState === "problem" ? "border-sun-200 bg-sun-50/40" : "";
                            const setLesson = (changes: { title?: string; content?: string }) =>
                              edit((x) => ({ ...x, lessons: { ...x.lessons, [lesson.id]: { ...x.lessons[lesson.id], ...changes } } }));
                            return (
                              <li key={lesson.id} className="relative">
                                <span className={`absolute -left-[1.4rem] top-[1.05rem] h-2.5 w-2.5 rounded-full ring-2 ring-white ${lessonState === "error" ? "bg-red-500" : lessonState === "problem" ? "bg-sun-500" : "bg-brand-500"}`} aria-hidden="true" />
                                <div className={`relative rounded-lg border transition-colors ${lessonTint || "border-slate-200 bg-slate-50/60 hover:border-slate-300"}`}>
                                  <details className="group">
                                    <summary className={`flex min-h-[44px] cursor-pointer list-none items-center gap-2.5 rounded-lg py-2 pl-3 [&::-webkit-details-marker]:hidden ${editable ? "pr-[7.25rem]" : "pr-3"}`}>
                                      <ChevronDownIcon size={16} className="shrink-0 -rotate-90 text-slate-400 transition-transform duration-200 group-open:rotate-0" />
                                      <span className="shrink-0 text-xs font-medium tabular-nums text-slate-500" aria-hidden="true">{mi + 1}.{li + 1}</span>
                                      <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-900">{values.title || t("untitledLesson")}</span>
                                      <SaveBadge state={lessonState} compact />
                                    </summary>
                                    <div className="space-y-3 border-t border-slate-200/80 px-3 pb-3 pt-3">
                                      <Field label={t("lessonName")}><Input disabled={!editable} maxLength={200} value={values.title} onChange={(e) => setLesson({ title: e.target.value })} /></Field>
                                      <MarkdownEditor aria-label={t("lessonContent")} disabled={!editable} rows={8} maxLength={30000} value={values.content} onChange={(content) => setLesson({ content })} />
                                      {itemNote(`lesson:${lesson.id}`)}
                                    </div>
                                  </details>
                                  {editable && <div className="absolute right-1 top-1">
                                    <ItemControls index={li} count={module.lessons.length} disabled={structureBusy} deleteLabel={t("deleteLesson")}
                                      onMove={(d) => moveLesson(module, li, d)} onDelete={() => deleteLesson(module, lesson)} />
                                  </div>}
                                </div>
                              </li>
                            );
                          })}
                          {editable && (
                            <li className="relative">
                              <span className="absolute -left-[1.45rem] top-[0.95rem] flex h-3 w-3 items-center justify-center rounded-full bg-white ring-2 ring-slate-300" aria-hidden="true" />
                              <details className="group rounded-lg border border-dashed border-slate-300 bg-white transition-colors open:border-brand-300 hover:border-brand-300">
                                <summary className="flex min-h-[44px] cursor-pointer list-none items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-brand-700 hover:bg-brand-50/50 [&::-webkit-details-marker]:hidden">
                                  <PlusIcon size={16} className="transition-transform duration-200 group-open:rotate-45" />{t("addLesson")}
                                </summary>
                                <form onSubmit={(e) => addLesson(e, module.id)} className="space-y-3 border-t border-slate-200 p-3">
                                  <Field label={t("lessonName")}><Input required maxLength={200} value={lessonDrafts[module.id]?.title || ""} onChange={(e) => setLessonDrafts((all) => ({ ...all, [module.id]: { title: e.target.value, content: all[module.id]?.content || "" } }))} /></Field>
                                  <div><Label>{t("lessonContent")}</Label><MarkdownEditor aria-label={t("lessonContent")} rows={6} maxLength={30000} value={lessonDrafts[module.id]?.content || ""} onChange={(value) => setLessonDrafts((all) => ({ ...all, [module.id]: { title: all[module.id]?.title || "", content: value } }))} /></div>
                                  <div className="flex justify-end">
                                    <Button size="sm" loading={isBusy(`structure:addLesson:${module.id}`)} disabled={structureBusy && !isBusy(`structure:addLesson:${module.id}`)}><PlusIcon size={15} />{t("addLesson")}</Button>
                                  </div>
                                </form>
                              </details>
                            </li>
                          )}
                        </ol>
                      </section>
                    );
                  })}
                  {editable && (
                    <form onSubmit={addModule} className="flex flex-col gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50/60 p-2.5 sm:flex-row sm:items-center sm:p-3">
                      <span className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-dashed border-slate-300 text-slate-400 sm:flex" aria-hidden="true"><PlusIcon size={16} /></span>
                      <Input aria-label={t("moduleName")} placeholder={t("moduleName")} required maxLength={160} value={moduleTitle} onChange={(e) => setModuleTitle(e.target.value)} className="min-w-0 flex-1" />
                      <Button className="shrink-0" variant="outline" loading={isBusy("structure:addModule")} disabled={structureBusy && !isBusy("structure:addModule")}>{t("addModule")}</Button>
                    </form>
                  )}
                </div>
              </Panel>

              {/* Assessment */}
              <form onSubmit={saveNow}>
                <Panel id="course-assessment" icon={<ClipboardIcon size={18} />} title={t("courseAssessment")}
                  meta={`${plural(quizDraft.questions.length, "questionsOne", "questionsMany")} · ${t("totalPoints").replace("{points}", String(totalPoints))}`}
                  aside={<SaveBadge state={autosave.state("quiz")} />}
                  footer={(autosave.state("quiz") === "problem" || autosave.state("quiz") === "error") && itemNote("quiz", "mr-auto")}>
                  <div className="space-y-5">
                    <p className="text-sm leading-relaxed text-slate-600">{t("assessmentAuthoringHelp")}</p>
                    <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_11rem]">
                      <Field label={t("assessmentTitle")}><Input required disabled={!editable} maxLength={200} value={quizDraft.title} onChange={(e) => changeQuiz((d) => ({ ...d, title: e.target.value }))} /></Field>
                      <Field label={t("passMarkPercent")}><Input type="number" min={0} max={100} step={1} required disabled={!editable} value={quizDraft.pass_mark} onChange={(e) => changeQuiz((d) => ({ ...d, pass_mark: Number(e.target.value) }))} /></Field>
                    </div>

                    <ol className="space-y-4">
                      {quizDraft.questions.map((question, questionIndex) => {
                        const label = t("questionNumber").replace("{number}", String(questionIndex + 1));
                        return (
                          <li key={questionIndex} className="rounded-xl border border-slate-200 bg-slate-50/50">
                            <div className="flex flex-wrap items-center gap-2 border-b border-slate-200/80 px-3 py-2.5 sm:px-4">
                              <span className="flex h-7 min-w-7 items-center justify-center rounded-md bg-ink px-1.5 text-xs font-semibold tabular-nums text-white" aria-hidden="true">{questionIndex + 1}</span>
                              <h3 className="mr-auto text-sm font-semibold text-slate-900">{label}</h3>
                              <Select aria-label={label} className="!w-auto !py-1.5 text-sm" disabled={!editable} value={question.type} onChange={(e) => updateQuizQuestion(questionIndex, {
                                type: e.target.value as "mcq" | "multi",
                                correct_answer: e.target.value === "multi" ? [String(question.correct_answer)] : String(Array.isArray(question.correct_answer) ? question.correct_answer[0] || "a" : question.correct_answer),
                              })}>
                                <option value="mcq">{t("singleChoice")}</option><option value="multi">{t("multipleChoice")}</option>
                              </Select>
                              {editable && quizDraft.questions.length > 1 && (
                                <Button type="button" variant="ghost" size="sm" className="hover:!bg-red-50 hover:!text-red-700"
                                  onClick={() => changeQuiz((d) => ({ ...d, questions: d.questions.filter((_, i) => i !== questionIndex) }))}>
                                  <TrashIcon size={15} />{t("removeQuestion")}
                                </Button>
                              )}
                            </div>
                            <div className="space-y-4 p-3 sm:p-4">
                              <Field label={t("questionPrompt")}><Textarea required disabled={!editable} rows={2} maxLength={2000} value={question.prompt} onChange={(e) => updateQuizQuestion(questionIndex, { prompt: e.target.value })} /></Field>
                              <div className="space-y-1.5">
                                {question.options.map((option, optionIndex) => {
                                  const selected = Array.isArray(question.correct_answer)
                                    ? question.correct_answer.includes(option.id)
                                    : question.correct_answer === option.id;
                                  return (
                                    <div key={option.id} className={`flex items-center gap-2.5 rounded-lg py-1.5 pl-3 pr-1.5 transition-colors ${selected ? "bg-brand-50 ring-1 ring-inset ring-brand-200" : "hover:bg-white"}`}>
                                      <input aria-label={t("correctAnswer")} type={question.type === "mcq" ? "radio" : "checkbox"} className="h-[18px] w-[18px] shrink-0 cursor-pointer disabled:cursor-not-allowed"
                                        name={`correct-${questionIndex}`} disabled={!editable} checked={selected}
                                        onChange={() => {
                                          if (question.type === "mcq") updateQuizQuestion(questionIndex, { correct_answer: option.id });
                                          else {
                                            const current = Array.isArray(question.correct_answer) ? question.correct_answer : [];
                                            const next = current.includes(option.id) ? current.filter((x) => x !== option.id) : [...current, option.id];
                                            updateQuizQuestion(questionIndex, { correct_answer: next });
                                          }
                                        }} />
                                      <span className="w-4 shrink-0 text-center text-xs font-semibold uppercase text-slate-500" aria-hidden="true">{String.fromCharCode(65 + optionIndex)}</span>
                                      <Input required aria-label={t("answerOption").replace("{number}", String(optionIndex + 1))} disabled={!editable} maxLength={500} value={option.text} className="min-w-0 flex-1"
                                        onChange={(e) => updateQuizQuestion(questionIndex, { options: question.options.map((row) => (row.id === option.id ? { ...row, text: e.target.value } : row)) })} />
                                      <span className={`hidden w-[4.5rem] shrink-0 items-center gap-1 text-xs font-semibold text-brand-700 sm:flex ${selected ? "" : "invisible"}`} aria-hidden="true">
                                        <CheckIcon size={14} />{t("correctTag")}
                                      </span>
                                      {editable && question.options.length > MIN_OPTIONS && (
                                        <button type="button" onClick={() => removeOption(questionIndex, option.id)}
                                          aria-label={t("removeOption").replace("{number}", String(optionIndex + 1))} title={t("removeOption").replace("{number}", String(optionIndex + 1))}
                                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-red-50 hover:text-red-700">
                                          <XIcon size={16} />
                                        </button>
                                      )}
                                    </div>
                                  );
                                })}
                                {missingCorrect(question) && (
                                  <p className="flex items-center gap-1.5 px-1 pt-1 text-xs font-medium text-red-700"><AlertIcon size={14} />{t("markOneCorrect")}</p>
                                )}
                                {editable && (
                                  <div className="flex items-center justify-between gap-3 pt-1">
                                    <Button type="button" variant="ghost" size="sm" className="!text-brand-700" disabled={question.options.length >= MAX_OPTIONS} onClick={() => addOption(questionIndex)}>
                                      <PlusIcon size={15} />{t("addOption")}
                                    </Button>
                                    <span className="text-xs text-slate-500">{t("optionsRange")}</span>
                                  </div>
                                )}
                              </div>
                              <Field label={t("questionPoints")} className="max-w-[9rem]"><Input type="number" min={0.1} max={100} step={0.1} required disabled={!editable} value={question.points} onChange={(e) => updateQuizQuestion(questionIndex, { points: Number(e.target.value) })} /></Field>
                            </div>
                          </li>
                        );
                      })}
                    </ol>
                    {editable && (
                      <button type="button" disabled={quizDraft.questions.length >= 100}
                        onClick={() => changeQuiz((d) => ({ ...d, questions: [...d.questions, blankQuiz().questions[0]] }))}
                        className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 text-sm font-semibold text-brand-700 transition-colors hover:border-brand-300 hover:bg-brand-50/50 disabled:opacity-50">
                        <PlusIcon size={16} />{t("addQuestion")}
                      </button>
                    )}
                  </div>
                </Panel>
              </form>

              {/* Materials */}
              <Panel id="course-materials" icon={<BookIcon size={18} />} title={t("materials")}
                meta={t("materialsCount").replace("{count}", String(course.learning_materials.length))}>
                <div className="space-y-4">
                  {course.status !== "archived" && (
                    <form onSubmit={uploadMaterial} className="space-y-3 rounded-xl border border-dashed border-slate-300 bg-slate-50/60 p-3 sm:p-4">
                      <div className="grid gap-3 sm:grid-cols-2">
                        <Field label={t("materialName")}><Input required maxLength={200} value={materialName} onChange={(e) => setMaterialName(e.target.value)} /></Field>
                        <Field label={t("choosePdf")} hint={t("pdfHint")}>
                          <Input type="file" accept="application/pdf,.pdf" onChange={(e) => setMaterialFile(e.target.files?.[0] || null)}
                            className="cursor-pointer !py-2 text-sm file:mr-3 file:cursor-pointer file:rounded-md file:border-0 file:bg-brand-50 file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-brand-800 hover:file:bg-brand-100" />
                        </Field>
                      </div>
                      <div className="flex justify-end">
                        <Button variant="outline" loading={isBusy("material:upload")} disabled={!materialFile}><PlusIcon size={16} />{t("uploadMaterial")}</Button>
                      </div>
                    </form>
                  )}
                  {course.learning_materials.length === 0 ? (
                    <div className="px-4 py-6 text-center">
                      <p className="font-medium text-slate-900">{t("noMaterialsYet")}</p>
                      <p className="mx-auto mt-1 max-w-sm text-sm text-slate-600">{t("noMaterialsBody")}</p>
                    </div>
                  ) : (
                    <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                      {course.learning_materials.map((material) => (
                        <li key={material.id} className="flex flex-wrap items-center gap-3 p-3 sm:flex-nowrap">
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-red-50 text-[10px] font-bold tracking-wide text-red-700 ring-1 ring-inset ring-red-100" aria-hidden="true">PDF</span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium text-slate-900">{material.title}</p>
                            <div className="mt-1">
                              {material.ingest_status === "processing" ? (
                                <Badge tone="blue" dot={false}><Spinner className="h-3 w-3" />{t("indexing")}</Badge>
                              ) : material.ingest_status === "failed" ? (
                                <div className="space-y-1">
                                  <Badge tone="red">{t("indexFailed")}</Badge>
                                  {material.ingest_error && <p className="text-xs text-red-700">{material.ingest_error}</p>}
                                </div>
                              ) : (
                                <Badge tone={material.is_approved ? "green" : "amber"} dot={!material.is_approved}>{material.is_approved && <CheckIcon size={12} />}{material.is_approved ? t("approved") : t("waitingApproval")}</Badge>
                              )}
                            </div>
                          </div>
                          {material.ingest_status !== "processing" && (!material.is_approved || material.ingest_status === "failed") && (
                            <Button type="button" size="sm" variant={material.ingest_status === "failed" ? "outline" : "primary"} className="ml-auto" loading={isBusy(`material:${material.id}`)} onClick={() => approveMaterial(material.id)}>
                              {material.ingest_status === "failed" ? t("retryIndex") : t("approveAndIndex")}
                            </Button>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </Panel>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
