"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { api, patch, post, put } from "@/lib/api";
import { useMe } from "@/lib/me";
import { useT } from "@/lib/i18n";
import type { TranslationKey } from "@/lib/i18n";
import type { CourseLesson, CourseModule, ManagedCourse } from "@/lib/types";
import { Badge, Button, Card, Field, Input, Label, PageHeader, Select, Textarea, Toast, BackLink } from "@/components/ui";
import { CheckIcon, ChevronDownIcon, PlusIcon } from "@/components/icons";
import { MarkdownEditor } from "@/components/markdown-editor";
import { useConfirm } from "@/components/confirm";

type LessonDraft = { title: string; content: string };
type QuizOption = { id: string; text: string };
type QuizQuestionDraft = { type: "mcq" | "multi"; prompt: string; options: QuizOption[]; correct_answer: string | string[]; points: number };
type QuizDraft = { title: string; pass_mark: number; questions: QuizQuestionDraft[] };
type CourseFields = Pick<ManagedCourse, "title" | "description" | "level" | "language">;

/** Unsaved edits, kept apart from server data so saving or reloading one item never discards another's edits. */
type Edits = {
  course?: Partial<CourseFields>;
  modules: Record<string, string>;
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

const statusTone = (s: string) => (s === "published" ? "green" : s === "draft" ? "amber" : "slate");

function move<T>(list: T[], index: number, delta: number): T[] {
  const next = [...list];
  const [item] = next.splice(index, 1);
  next.splice(index + delta, 0, item);
  return next;
}

function TrashIcon() {
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></svg>;
}

/** Up / down / delete controls shared by modules and lessons. */
function ItemControls({ index, count, disabled, onMove, onDelete, deleteLabel }: {
  index: number; count: number; disabled: boolean; onMove: (delta: number) => void; onDelete: () => void; deleteLabel: string;
}) {
  const { t } = useT();
  const btn = "flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-30 disabled:hover:bg-transparent";
  return (
    <div className="flex shrink-0 items-center">
      <button type="button" className={btn} aria-label={t("moveUp")} title={t("moveUp")} disabled={disabled || index === 0} onClick={() => onMove(-1)}>
        <ChevronDownIcon size={18} className="rotate-180" />
      </button>
      <button type="button" className={btn} aria-label={t("moveDown")} title={t("moveDown")} disabled={disabled || index === count - 1} onClick={() => onMove(1)}>
        <ChevronDownIcon size={18} />
      </button>
      <button type="button" className={`${btn} hover:!bg-red-50 hover:!text-red-700`} aria-label={deleteLabel} title={deleteLabel} disabled={disabled} onClick={onDelete}>
        <TrashIcon />
      </button>
    </div>
  );
}

const DirtyBadge = () => {
  const { t } = useT();
  return <Badge tone="amber">{t("unsavedChanges")}</Badge>;
};

export default function CourseManagementPage() {
  const me = useMe();
  const { t } = useT();
  const confirm = useConfirm();
  const isAdmin = me.roles.includes("admin");
  const isStaff = isAdmin || me.roles.includes("instructor");
  const [courses, setCourses] = useState<ManagedCourse[]>([]);
  const [course, setCourse] = useState<ManagedCourse | null>(null);
  const [edits, setEdits] = useState<Edits>(noEdits);
  const [createTitle, setCreateTitle] = useState("");
  const [createDescription, setCreateDescription] = useState("");
  const [moduleTitle, setModuleTitle] = useState("");
  const [lessonDrafts, setLessonDrafts] = useState<Record<string, LessonDraft>>({});
  const [quizDraft, setQuizDraft] = useState<QuizDraft>(blankQuiz);
  const [quizDirty, setQuizDirty] = useState(false);
  const [materialName, setMaterialName] = useState("");
  const [materialFile, setMaterialFile] = useState<File | null>(null);
  const [busy, setBusy] = useState<Set<string>>(new Set());
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const loadSeq = useRef(0);
  const clearMessage = useCallback(() => setMessage(""), []);
  const clearError = useCallback(() => setError(""), []);

  const dirty = !!edits.course || Object.keys(edits.modules).length > 0 || Object.keys(edits.lessons).length > 0 || quizDirty
    || Object.values(lessonDrafts).some((d) => d.title.trim() || d.content.trim()) || !!moduleTitle.trim();

  // Warn before leaving with unsaved work: closing the tab, reloading, or following an in-app link.
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest("a");
      if (!a || a.target === "_blank" || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
      if (new URL(a.href, location.href).origin !== location.origin) return;
      if (!window.confirm(t("unsavedLeave"))) { e.preventDefault(); e.stopPropagation(); }
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("click", onClick, true);
    return () => { window.removeEventListener("beforeunload", onBeforeUnload); document.removeEventListener("click", onClick, true); };
  }, [dirty, t]);

  const loadCourses = useCallback(async () => {
    try { setCourses(await api<ManagedCourse[]>("/admin/courses")); }
    catch (e: any) { setError(e.message); }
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
    setCourse(result);
    setEdits(noEdits()); setLessonDrafts({}); setModuleTitle(""); setQuizDirty(false);
    setQuizDraft(quiz ? {
      title: quiz.title, pass_mark: Number(quiz.pass_mark),
      questions: quiz.questions.map((q: any) => ({
        type: q.type, prompt: q.prompt, options: q.options,
        correct_answer: q.correct_answer, points: Number(q.points),
      })),
    } : blankQuiz());
  }, []);

  useEffect(() => { if (isStaff) loadCourses(); }, [isStaff, loadCourses]);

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

  /** Run an action, showing a spinner only on the control identified by `key`. */
  async function act(key: string, fn: () => Promise<void>, success?: TranslationKey) {
    setBusy((b) => new Set(b).add(key)); setError("");
    try {
      await fn();
      if (success) setMessage(t(success));
    } catch (e: any) {
      setError(e.message || t("somethingWrong"));
    } finally {
      setBusy((b) => { const n = new Set(b); n.delete(key); return n; });
    }
  }
  const isBusy = (key: string) => busy.has(key);
  // Structural changes (add, delete, reorder, status) run one at a time.
  const structureBusy = Array.from(busy).some((k) => k.startsWith("structure"));

  async function selectCourse(id: string) {
    if (id === course?.id) return;
    if (dirty && !(await confirm({ title: t("unsavedLeave"), destructive: true }))) return;
    act(`open:${id}`, () => openCourse(id));
  }

  async function createCourse(e: React.FormEvent) {
    e.preventDefault();
    if (dirty && !(await confirm({ title: t("unsavedLeave"), destructive: true }))) return;
    await act("structure:create", async () => {
      const created = await post<{ id: string }>("/admin/courses", {
        title: createTitle, description: createDescription, level: "beginner", language: "en",
      });
      setCreateTitle(""); setCreateDescription("");
      await Promise.all([loadCourses(), openCourse(created.id)]);
    }, "courseCreated");
  }

  if (!isStaff) return <Card><p className="text-sm">{t("managerNotAuthorized")}</p></Card>;

  const id = course?.id || "";
  const base = `/admin/courses/${encodeURIComponent(id)}`;
  const editable = course?.status === "draft";
  const fields: CourseFields | null = course && {
    title: edits.course?.title ?? course.title,
    description: edits.course?.description ?? course.description,
    level: edits.course?.level ?? course.level,
    language: edits.course?.language ?? course.language,
  };
  const setCourseField = (changes: Partial<CourseFields>) => setEdits((e) => ({ ...e, course: { ...e.course, ...changes } }));
  const moduleTitleOf = (m: CourseModule) => edits.modules[m.id] ?? m.title;
  const lessonOf = (l: CourseLesson) => ({ title: edits.lessons[l.id]?.title ?? l.title, content: edits.lessons[l.id]?.content ?? (l.content || "") });
  const clearModuleEdit = (mid: string) => setEdits((e) => { const modules = { ...e.modules }; delete modules[mid]; return { ...e, modules }; });
  const clearLessonEdit = (lid: string) => setEdits((e) => { const lessons = { ...e.lessons }; delete lessons[lid]; return { ...e, lessons }; });

  // --- Saves apply the change locally instead of reloading, so other unsaved edits stay put. ---
  const saveCourse = (e: React.FormEvent) => {
    e.preventDefault();
    if (!course || !fields || !edits.course) return;
    act("course", async () => {
      const body = { title: fields.title, description: fields.description || "", level: fields.level || "beginner", language: fields.language };
      await patch(base, body);
      setCourse((c) => c && { ...c, ...body });
      setCourses((list) => list.map((c) => (c.id === course.id ? { ...c, title: body.title } : c)));
      setEdits((e) => ({ ...e, course: undefined }));
    }, "saved");
  };
  const saveModule = (m: CourseModule) => act(`module:${m.id}`, async () => {
    const title = moduleTitleOf(m);
    await patch(`${base}/modules/${m.id}`, { title });
    setCourse((c) => c && { ...c, modules: c.modules.map((x) => (x.id === m.id ? { ...x, title } : x)) });
    clearModuleEdit(m.id);
  }, "saved");
  const saveLesson = (m: CourseModule, l: CourseLesson) => act(`lesson:${l.id}`, async () => {
    const values = lessonOf(l);
    await patch(`${base}/modules/${m.id}/lessons/${l.id}`, values);
    setCourse((c) => c && { ...c, modules: c.modules.map((x) => (x.id === m.id
      ? { ...x, lessons: x.lessons.map((y) => (y.id === l.id ? { ...y, ...values } : y)) } : x)) });
    clearLessonEdit(l.id);
  }, "saved");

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
    if (confirmKey && !(await confirm({ title: t(confirmKey), destructive: action === "archive" }))) return;
    const success = { publish: "coursePublished", archive: "courseArchived", restore: "courseRestored" }[action] as TranslationKey;
    act(`structure:${action}`, async () => {
      await post(`${base}/${action}`);
      await Promise.all([reloadCourse(id), loadCourses()]);
    }, success);
  };

  const uploadMaterial = (e: React.FormEvent) => {
    e.preventDefault();
    if (!materialFile) return;
    act("material:upload", async () => {
      const form = new FormData();
      form.set("title", materialName);
      form.set("file", materialFile);
      await api(`${base}/materials`, { method: "POST", body: form });
      setMaterialName(""); setMaterialFile(null);
      (e.target as HTMLFormElement).reset();
      await reloadCourse(id);
    }, "materialUploaded");
  };
  const approveMaterial = (materialId: string) => act(`material:${materialId}`, async () => {
    await post(`${base}/materials/${materialId}/approve-and-ingest`);
    await reloadCourse(id);
  }, "materialIndexed");

  const saveQuiz = (e: React.FormEvent) => {
    e.preventDefault();
    act("quiz", async () => {
      await put(`${base}/assessment`, {
        ...quizDraft, questions: quizDraft.questions.map((q) => ({ ...q, points: Number(q.points) })),
      });
      setQuizDirty(false);
    }, "assessmentSaved");
  };
  const changeQuiz = (fn: (d: QuizDraft) => QuizDraft) => { setQuizDraft(fn); setQuizDirty(true); };
  const updateQuizQuestion = (index: number, changes: Partial<QuizQuestionDraft>) =>
    changeQuiz((d) => ({ ...d, questions: d.questions.map((q, i) => (i === index ? { ...q, ...changes } : q)) }));

  return (
    <div className="space-y-4">
      <BackLink href="/admin">{t("admin")}</BackLink>
      <PageHeader title={t("courseManagement")} subtitle={t("courseManagementIntro")} />
      {/* Floating notices stay visible on this long editing page. */}
      <Toast msg={message} onDone={clearMessage} />
      <Toast msg={error} onDone={clearError} tone="error" duration={8000} />

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-4 lg:sticky lg:top-20 lg:self-start">
          <Card className="space-y-3">
            <h2 className="flex items-center gap-2 font-semibold"><PlusIcon size={18} />{t("createCourse")}</h2>
            <form onSubmit={createCourse} className="space-y-3">
              <Field label={t("courseTitle")}><Input required maxLength={160} value={createTitle} onChange={(e) => setCreateTitle(e.target.value)} /></Field>
              <Field label={t("courseDescription")}><Textarea rows={3} maxLength={4000} value={createDescription} onChange={(e) => setCreateDescription(e.target.value)} /></Field>
              <Button loading={isBusy("structure:create")} disabled={!createTitle.trim()}>{t("createCourse")}</Button>
            </form>
          </Card>

          <Card className="space-y-3">
            <h2 className="font-semibold">{t("existingCourses")}</h2>
            {courses.length === 0
              ? <p className="text-sm text-slate-600">{t("noCoursesYet")}</p>
              : <div className="space-y-2">{courses.map((item) => (
                <button key={item.id} type="button" onClick={() => selectCourse(item.id)} aria-pressed={course?.id === item.id}
                  className={`w-full rounded-xl border p-3 text-left transition-colors ${course?.id === item.id ? "border-brand-500 bg-brand-50 ring-1 ring-brand-500" : "border-slate-200 hover:bg-slate-50"}`}>
                  <span className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold">{item.title}</span>
                    <Badge tone={statusTone(item.status)}>{isBusy(`open:${item.id}`) ? "…" : t(item.status)}</Badge>
                  </span>
                </button>
              ))}</div>}
          </Card>
        </div>

        <div className="space-y-4 lg:col-span-2">
          {!course && courses.length > 0 && <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">{t("selectCourse")}</div>}
          {course && fields && (
            <>
              <Card className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-semibold">{course.title}</h2>
                  <span className="flex items-center gap-2">
                    {edits.course && <DirtyBadge />}
                    <Badge tone={statusTone(course.status)}>{t(course.status)}</Badge>
                  </span>
                </div>
                {course.status === "published" && <p className="text-xs text-slate-600">{t("publishedReadOnly")}</p>}
                {course.status === "archived" && <p className="text-xs text-slate-600">{t("archivedHelp")}</p>}
                <form onSubmit={saveCourse} className="space-y-3">
                  <Field label={t("courseTitle")}><Input required disabled={!editable} maxLength={160} value={fields.title} onChange={(e) => setCourseField({ title: e.target.value })} /></Field>
                  <Field label={t("courseDescription")}><Textarea disabled={!editable} rows={3} maxLength={4000} value={fields.description || ""} onChange={(e) => setCourseField({ description: e.target.value })} /></Field>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label={t("courseLevel")}><Select disabled={!editable} value={fields.level || "beginner"} onChange={(e) => setCourseField({ level: e.target.value })}>
                      <option value="beginner">{t("beginner")}</option><option value="intermediate">{t("intermediate")}</option><option value="advanced">{t("advanced")}</option>
                    </Select></Field>
                    <Field label={t("courseLanguage")}><Select disabled={!editable} value={fields.language} onChange={(e) => setCourseField({ language: e.target.value as "en" | "sw" })}>
                      <option value="en">{t("english")}</option><option value="sw">{t("kiswahili")}</option>
                    </Select></Field>
                  </div>
                  {editable && <Button loading={isBusy("course")} disabled={!edits.course}>{t("saveCourse")}</Button>}
                </form>
                {isAdmin && (
                  <div className="space-y-2 border-t pt-3">
                    {course.status === "draft" && <p className="text-xs text-slate-600">{t("onlyDraftPublish")}</p>}
                    <div className="flex flex-wrap gap-2">
                      {course.status === "draft" && <Button type="button" variant="outline" loading={isBusy("structure:publish")} disabled={structureBusy} onClick={() => setStatus("publish")}>{t("publishCourse")}</Button>}
                      {course.status !== "archived" && <Button type="button" variant="danger" loading={isBusy("structure:archive")} disabled={structureBusy} onClick={() => setStatus("archive")}>{t("archiveCourse")}</Button>}
                      {course.status === "archived" && <Button type="button" variant="outline" loading={isBusy("structure:restore")} disabled={structureBusy} onClick={() => setStatus("restore")}>{t("restoreCourse")}</Button>}
                    </div>
                  </div>
                )}
              </Card>

              <Card className="space-y-3">
                <h2 className="font-semibold">{t("modules")}</h2>
                {course.modules.map((module, mi) => {
                  const moduleDirty = module.id in edits.modules;
                  return (
                    <section key={module.id} className="space-y-3 rounded-xl border border-slate-200 p-3" aria-label={moduleTitleOf(module)}>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold">{mi + 1}</span>
                        <Input aria-label={t("moduleName")} disabled={!editable} value={moduleTitleOf(module)} className="min-w-0 flex-1"
                          onChange={(e) => setEdits((x) => ({ ...x, modules: { ...x.modules, [module.id]: e.target.value } }))} />
                        {editable && <>
                          <Button type="button" variant="outline" className="shrink-0" disabled={!moduleDirty} loading={isBusy(`module:${module.id}`)} onClick={() => saveModule(module)}>{t("saveModule")}</Button>
                          <ItemControls index={mi} count={course.modules.length} disabled={structureBusy} deleteLabel={t("deleteModule")}
                            onMove={(d) => moveModule(mi, d)} onDelete={() => deleteModule(module)} />
                        </>}
                      </div>
                      {moduleDirty && <DirtyBadge />}
                      {module.lessons.map((lesson, li) => {
                        const values = lessonOf(lesson);
                        const lessonDirty = lesson.id in edits.lessons;
                        const setLesson = (changes: { title?: string; content?: string }) =>
                          setEdits((x) => ({ ...x, lessons: { ...x.lessons, [lesson.id]: { ...x.lessons[lesson.id], ...changes } } }));
                        return (
                          <div key={lesson.id} className="flex items-start gap-1 rounded-lg bg-slate-50">
                            <details className="group min-w-0 flex-1" open={lessonDirty || undefined}>
                              <summary className="flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2.5 hover:bg-slate-100">
                                <ChevronDownIcon size={16} className="shrink-0 -rotate-90 text-slate-400 transition-transform group-open:rotate-0" />
                                <span className="min-w-0 flex-1 truncate text-sm font-medium">{values.title || "—"}</span>
                                {lessonDirty && <DirtyBadge />}
                              </summary>
                              <div className="space-y-2 px-3 pb-3">
                                <Input aria-label={t("lessonName")} disabled={!editable} value={values.title} onChange={(e) => setLesson({ title: e.target.value })} />
                                <MarkdownEditor aria-label={t("lessonContent")} disabled={!editable} rows={8} maxLength={30000} value={values.content} onChange={(content) => setLesson({ content })} />
                                {editable && <Button type="button" variant="outline" disabled={!lessonDirty} loading={isBusy(`lesson:${lesson.id}`)} onClick={() => saveLesson(module, lesson)}>{t("saveLesson")}</Button>}
                              </div>
                            </details>
                            {editable && <div className="pt-0.5">
                              <ItemControls index={li} count={module.lessons.length} disabled={structureBusy} deleteLabel={t("deleteLesson")}
                                onMove={(d) => moveLesson(module, li, d)} onDelete={() => deleteLesson(module, lesson)} />
                            </div>}
                          </div>
                        );
                      })}
                      {editable && (
                        <details className="group rounded-lg border border-dashed border-slate-300">
                          <summary className="flex cursor-pointer items-center gap-2 px-3 py-2.5 text-sm font-medium text-brand-700 hover:bg-slate-50">
                            <PlusIcon size={16} />{t("addLesson")}
                          </summary>
                          <form onSubmit={(e) => addLesson(e, module.id)} className="space-y-2 border-t p-3">
                            <Field label={t("lessonName")}><Input required maxLength={200} value={lessonDrafts[module.id]?.title || ""} onChange={(e) => setLessonDrafts((all) => ({ ...all, [module.id]: { title: e.target.value, content: all[module.id]?.content || "" } }))} /></Field>
                            <div><Label>{t("lessonContent")}</Label><MarkdownEditor aria-label={t("lessonContent")} rows={6} maxLength={30000} value={lessonDrafts[module.id]?.content || ""} onChange={(value) => setLessonDrafts((all) => ({ ...all, [module.id]: { title: all[module.id]?.title || "", content: value } }))} /></div>
                            <Button loading={isBusy(`structure:addLesson:${module.id}`)} disabled={structureBusy && !isBusy(`structure:addLesson:${module.id}`)}>{t("addLesson")}</Button>
                          </form>
                        </details>
                      )}
                    </section>
                  );
                })}
                {editable && <form onSubmit={addModule} className="flex gap-2 border-t pt-3">
                  <Input aria-label={t("moduleName")} placeholder={t("moduleName")} required maxLength={160} value={moduleTitle} onChange={(e) => setModuleTitle(e.target.value)} />
                  <Button className="shrink-0" loading={isBusy("structure:addModule")} disabled={structureBusy && !isBusy("structure:addModule")}>{t("addModule")}</Button>
                </form>}
              </Card>

              <Card className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-semibold">{t("courseAssessment")}</h2>
                  {quizDirty && <DirtyBadge />}
                </div>
                <p className="text-xs text-slate-600">{t("assessmentAuthoringHelp")}</p>
                <form onSubmit={saveQuiz} className="space-y-4">
                  <Field label={t("assessmentTitle")}><Input required disabled={!editable} maxLength={200} value={quizDraft.title} onChange={(e) => changeQuiz((d) => ({ ...d, title: e.target.value }))} /></Field>
                  <Field label={t("passMarkPercent")}><Input type="number" min={0} max={100} step={1} required disabled={!editable} value={quizDraft.pass_mark} onChange={(e) => changeQuiz((d) => ({ ...d, pass_mark: Number(e.target.value) }))} /></Field>
                  {quizDraft.questions.map((question, questionIndex) => (
                    <section key={questionIndex} className="space-y-3 rounded-xl border p-3">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-semibold">{t("questionNumber").replace("{number}", String(questionIndex + 1))}</h3>
                        <Select aria-label={t("questionNumber").replace("{number}", String(questionIndex + 1))} className="!w-auto" disabled={!editable} value={question.type} onChange={(e) => updateQuizQuestion(questionIndex, {
                          type: e.target.value as "mcq" | "multi",
                          correct_answer: e.target.value === "multi" ? [String(question.correct_answer)] : String(Array.isArray(question.correct_answer) ? question.correct_answer[0] || "a" : question.correct_answer),
                        })}>
                          <option value="mcq">{t("singleChoice")}</option><option value="multi">{t("multipleChoice")}</option>
                        </Select>
                      </div>
                      <Field label={t("questionPrompt")}><Textarea required disabled={!editable} rows={2} maxLength={2000} value={question.prompt} onChange={(e) => updateQuizQuestion(questionIndex, { prompt: e.target.value })} /></Field>
                      <div className="space-y-2">
                        {question.options.map((option, optionIndex) => {
                          const selected = Array.isArray(question.correct_answer)
                            ? question.correct_answer.includes(option.id)
                            : question.correct_answer === option.id;
                          return <div key={option.id} className="flex items-center gap-2">
                            <input aria-label={t("correctAnswer")} type={question.type === "mcq" ? "radio" : "checkbox"} className="h-4 w-4"
                              name={`correct-${questionIndex}`} disabled={!editable} checked={selected}
                              onChange={() => {
                                if (question.type === "mcq") updateQuizQuestion(questionIndex, { correct_answer: option.id });
                                else {
                                  const current = Array.isArray(question.correct_answer) ? question.correct_answer : [];
                                  const next = current.includes(option.id) ? current.filter((x) => x !== option.id) : [...current, option.id];
                                  updateQuizQuestion(questionIndex, { correct_answer: next });
                                }
                              }} />
                            <Input required aria-label={t("answerOption").replace("{number}", String(optionIndex + 1))} disabled={!editable} maxLength={500} value={option.text}
                              onChange={(e) => updateQuizQuestion(questionIndex, { options: question.options.map((row) => (row.id === option.id ? { ...row, text: e.target.value } : row)) })} />
                          </div>;
                        })}
                      </div>
                      <Field label={t("questionPoints")}><Input type="number" min={0.1} max={100} step={0.1} required disabled={!editable} value={question.points} onChange={(e) => updateQuizQuestion(questionIndex, { points: Number(e.target.value) })} /></Field>
                      {editable && quizDraft.questions.length > 1 && <Button type="button" variant="ghost" onClick={() => changeQuiz((d) => ({ ...d, questions: d.questions.filter((_, i) => i !== questionIndex) }))}>{t("removeQuestion")}</Button>}
                    </section>
                  ))}
                  {editable && <div className="flex flex-wrap gap-2">
                    <Button type="button" variant="outline" disabled={quizDraft.questions.length >= 100} onClick={() => changeQuiz((d) => ({ ...d, questions: [...d.questions, blankQuiz().questions[0]] }))}>{t("addQuestion")}</Button>
                    <Button loading={isBusy("quiz")} disabled={!quizDraft.title.trim()}>{t("saveAssessment")}</Button>
                  </div>}
                </form>
              </Card>

              <Card className="space-y-3">
                <h2 className="font-semibold">{t("materials")}</h2>
                <form onSubmit={uploadMaterial} className="space-y-3">
                  <Field label={t("materialName")}><Input required maxLength={200} value={materialName} onChange={(e) => setMaterialName(e.target.value)} /></Field>
                  <Field label={t("choosePdf")}><Input type="file" accept="application/pdf,.pdf" disabled={course.status === "archived"} onChange={(e) => setMaterialFile(e.target.files?.[0] || null)} /></Field>
                  <Button loading={isBusy("material:upload")} disabled={!materialFile || course.status === "archived"}>{t("uploadMaterial")}</Button>
                </form>
                <div className="space-y-2">
                  {course.learning_materials.map((material) => (
                    <div key={material.id} className="flex items-center justify-between gap-3 rounded-lg border p-3">
                      <div><p className="text-sm font-medium">{material.title}</p>
                        {material.ingest_status === "processing" ? (
                          <Badge tone="blue" className="mt-1">{t("indexing")}</Badge>
                        ) : material.ingest_status === "failed" ? (
                          <div className="mt-1 space-y-1">
                            <Badge tone="red">{t("indexFailed")}</Badge>
                            {material.ingest_error && <p className="text-xs text-red-700">{material.ingest_error}</p>}
                          </div>
                        ) : (
                          <Badge tone={material.is_approved ? "green" : "amber"} className="mt-1">{material.is_approved && <CheckIcon size={12} />}{material.is_approved ? t("approved") : t("waitingApproval")}</Badge>
                        )}</div>
                      {material.ingest_status !== "processing" && (!material.is_approved || material.ingest_status === "failed") && (
                        <Button type="button" variant="outline" loading={isBusy(`material:${material.id}`)} onClick={() => approveMaterial(material.id)}>
                          {material.ingest_status === "failed" ? t("retryIndex") : t("approveAndIndex")}
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              </Card>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
