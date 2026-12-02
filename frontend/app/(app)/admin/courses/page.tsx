"use client";

import { useCallback, useEffect, useState } from "react";
import { api, patch, post, put } from "@/lib/api";
import { useMe } from "@/lib/me";
import { useT } from "@/lib/i18n";
import type { TranslationKey } from "@/lib/i18n";
import type { ManagedCourse } from "@/lib/types";
import { Button, Card, ErrorText, Input, Label, Select, Textarea } from "@/components/ui";

type LessonDraft = { title: string; content: string };
type QuizOption = { id: string; text: string };
type QuizQuestionDraft = { type: "mcq" | "multi"; prompt: string; options: QuizOption[]; correct_answer: string | string[]; points: number };
type QuizDraft = { title: string; pass_mark: number; questions: QuizQuestionDraft[] };

function blankQuiz(): QuizDraft {
  return { title: "", pass_mark: 70, questions: [{
    type: "mcq", prompt: "", points: 1,
    options: [{ id: "a", text: "" }, { id: "b", text: "" }, { id: "c", text: "" }, { id: "d", text: "" }],
    correct_answer: "a",
  }] };
}

export default function CourseManagementPage() {
  const me = useMe();
  const { t } = useT();
  const isAdmin = me.roles.includes("admin");
  const isStaff = isAdmin || me.roles.includes("instructor");
  const [courses, setCourses] = useState<ManagedCourse[]>([]);
  const [course, setCourse] = useState<ManagedCourse | null>(null);
  const [selectedId, setSelectedId] = useState("");
  const [createTitle, setCreateTitle] = useState("");
  const [createDescription, setCreateDescription] = useState("");
  const [moduleTitle, setModuleTitle] = useState("");
  const [lessonDrafts, setLessonDrafts] = useState<Record<string, LessonDraft>>({});
  const [quizDraft, setQuizDraft] = useState<QuizDraft>(blankQuiz);
  const [materialName, setMaterialName] = useState("");
  const [materialFile, setMaterialFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadCourses = useCallback(async () => {
    try {
      setError("");
      setCourses(await api<ManagedCourse[]>("/admin/courses"));
    } catch (e: any) {
      setError(e.message);
    }
  }, []);

  const loadCourse = useCallback(async (id: string) => {
    const result = await api<ManagedCourse>(`/admin/courses/${encodeURIComponent(id)}`);
    setCourse(result);
    const quiz = await api<any>(`/admin/courses/${encodeURIComponent(id)}/assessment`);
    setQuizDraft(quiz ? {
      title: quiz.title, pass_mark: Number(quiz.pass_mark),
      questions: quiz.questions.map((q: any) => ({
        type: q.type, prompt: q.prompt, options: q.options,
        correct_answer: q.correct_answer, points: Number(q.points),
      })),
    } : blankQuiz());
    setSelectedId(id);
  }, []);

  useEffect(() => { if (isStaff) loadCourses(); }, [isStaff, loadCourses]);

  async function act(fn: () => Promise<void>, success?: TranslationKey) {
    setBusy(true); setError(""); setMessage("");
    try {
      await fn();
      if (success) setMessage(t(success));
    } catch (e: any) {
      setError(e.message || "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  async function createCourse(e: React.FormEvent) {
    e.preventDefault();
    await act(async () => {
      const created = await post<{ id: string }>("/admin/courses", {
        title: createTitle, description: createDescription, level: "beginner", language: "en",
      });
      setCreateTitle(""); setCreateDescription("");
      await loadCourses();
      await loadCourse(created.id);
    }, "courseCreated");
  }

  async function saveCourse(e: React.FormEvent) {
    e.preventDefault();
    if (!course) return;
    await act(async () => {
      await patch(`/admin/courses/${course.id}`, {
        title: course.title, description: course.description || "", level: course.level || "beginner",
        language: course.language,
      });
      await loadCourse(course.id); await loadCourses();
    }, "saved");
  }

  async function addModule(e: React.FormEvent) {
    e.preventDefault();
    if (!course) return;
    await act(async () => {
      await post(`/admin/courses/${course.id}/modules`, { title: moduleTitle });
      setModuleTitle(""); await loadCourse(course.id); await loadCourses();
    }, "moduleAdded");
  }

  async function saveModule(moduleId: string, title: string) {
    if (!course) return;
    await act(async () => {
      await patch(`/admin/courses/${course.id}/modules/${moduleId}`, { title });
      await loadCourse(course.id);
    }, "saved");
  }

  async function addLesson(e: React.FormEvent, moduleId: string) {
    e.preventDefault();
    if (!course) return;
    const draft = lessonDrafts[moduleId] || { title: "", content: "" };
    await act(async () => {
      await post(`/admin/courses/${course.id}/modules/${moduleId}/lessons`, draft);
      setLessonDrafts((all) => ({ ...all, [moduleId]: { title: "", content: "" } }));
      await loadCourse(course.id); await loadCourses();
    }, "lessonAdded");
  }

  async function saveLesson(moduleId: string, lessonId: string, title: string, content: string) {
    if (!course) return;
    await act(async () => {
      await patch(`/admin/courses/${course.id}/modules/${moduleId}/lessons/${lessonId}`, { title, content });
      await loadCourse(course.id);
    }, "saved");
  }

  async function uploadMaterial(e: React.FormEvent) {
    e.preventDefault();
    if (!course || !materialFile) return;
    await act(async () => {
      const form = new FormData();
      form.set("title", materialName);
      form.set("file", materialFile);
      await api(`/admin/courses/${course.id}/materials`, { method: "POST", body: form });
      setMaterialName(""); setMaterialFile(null);
      await loadCourse(course.id); await loadCourses();
    }, "materialUploaded");
  }

  async function approveMaterial(materialId: string) {
    if (!course) return;
    await act(async () => {
      await post(`/admin/courses/${course.id}/materials/${materialId}/approve-and-ingest`);
      await loadCourse(course.id);
    }, "materialIndexed");
  }

  async function saveQuiz(e: React.FormEvent) {
    e.preventDefault();
    if (!course) return;
    await act(async () => {
      await put(`/admin/courses/${course.id}/assessment`, {
        ...quizDraft,
        questions: quizDraft.questions.map((question) => ({
          ...question, points: Number(question.points),
        })),
      });
      await loadCourse(course.id);
    }, "assessmentSaved");
  }

  function updateQuizQuestion(index: number, changes: Partial<QuizQuestionDraft>) {
    setQuizDraft((draft) => ({
      ...draft,
      questions: draft.questions.map((question, i) => i === index ? { ...question, ...changes } : question),
    }));
  }

  function addQuizQuestion() {
    const blank = blankQuiz().questions[0];
    setQuizDraft((draft) => ({ ...draft, questions: [...draft.questions, blank] }));
  }

  async function publishCourse() {
    if (!course) return;
    await act(async () => {
      await post(`/admin/courses/${course.id}/publish`);
      await loadCourse(course.id); await loadCourses();
    }, "coursePublished");
  }

  if (!isStaff) return <Card><p className="text-sm">{t("managerNotAuthorized")}</p></Card>;

  const editable = course?.status === "draft";
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-semibold">{t("courseManagement")}</h1>
        <p className="mt-1 text-sm text-slate-600">{t("courseManagementIntro")}</p>
      </div>
      <ErrorText msg={error} />
      {message && <p className="rounded-lg bg-brand-50 p-3 text-sm text-brand-700">{message}</p>}

      <Card className="space-y-3">
        <h2 className="font-semibold">{t("createCourse")}</h2>
        <form onSubmit={createCourse} className="space-y-3">
          <div><Label>{t("courseTitle")}</Label><Input required maxLength={160} value={createTitle} onChange={(e) => setCreateTitle(e.target.value)} /></div>
          <div><Label>{t("courseDescription")}</Label><Textarea rows={3} maxLength={4000} value={createDescription} onChange={(e) => setCreateDescription(e.target.value)} /></div>
          <Button disabled={busy || !createTitle.trim()}>{busy ? t("loading") : t("createCourse")}</Button>
        </form>
      </Card>

      <Card className="space-y-3">
        <h2 className="font-semibold">{t("existingCourses")}</h2>
        {courses.length === 0
          ? <p className="text-sm text-slate-600">{t("noCoursesYet")}</p>
          : <div className="space-y-2">{courses.map((item) => (
            <button key={item.id} type="button" onClick={() => act(() => loadCourse(item.id))}
              className={`w-full rounded-xl border p-3 text-left ${selectedId === item.id ? "border-brand-500 bg-brand-50" : "border-slate-200"}`}>
              <span className="block text-sm font-semibold">{item.title}</span>
              <span className="text-xs text-slate-500">{t(item.status)}</span>
            </button>
          ))}</div>}
      </Card>

      {!course && courses.length > 0 && <p className="text-sm text-slate-500">{t("selectCourse")}</p>}
      {course && (
        <>
          <Card className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-semibold">{course.title}</h2>
              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs">{t(course.status)}</span>
            </div>
            {!editable && <p className="text-xs text-slate-600">{t("publishedReadOnly")}</p>}
            <form onSubmit={saveCourse} className="space-y-3">
              <div><Label>{t("courseTitle")}</Label><Input required disabled={!editable} maxLength={160} value={course.title} onChange={(e) => setCourse({ ...course, title: e.target.value })} /></div>
              <div><Label>{t("courseDescription")}</Label><Textarea disabled={!editable} rows={3} maxLength={4000} value={course.description || ""} onChange={(e) => setCourse({ ...course, description: e.target.value })} /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><Label>{t("courseLevel")}</Label><Select disabled={!editable} value={course.level || "beginner"} onChange={(e) => setCourse({ ...course, level: e.target.value })}>
                  <option value="beginner">{t("beginner")}</option><option value="intermediate">{t("intermediate")}</option><option value="advanced">{t("advanced")}</option>
                </Select></div>
                <div><Label>{t("courseLanguage")}</Label><Select disabled={!editable} value={course.language} onChange={(e) => setCourse({ ...course, language: e.target.value as "en" | "sw" })}>
                  <option value="en">{t("english")}</option><option value="sw">{t("kiswahili")}</option>
                </Select></div>
              </div>
              {editable && <Button disabled={busy}>{busy ? t("saving") : t("saveCourse")}</Button>}
            </form>
            {isAdmin && course.status === "draft" && <div className="space-y-2 border-t pt-3">
              <p className="text-xs text-slate-600">{t("onlyDraftPublish")}</p>
              <Button type="button" variant="outline" disabled={busy} onClick={publishCourse}>{t("publishCourse")}</Button>
            </div>}
          </Card>

          <Card className="space-y-3">
            <h2 className="font-semibold">{t("modules")}</h2>
            {course.modules.map((module) => (
              <section key={module.id} className="space-y-3 rounded-xl border border-slate-200 p-3">
                <div className="flex gap-2">
                  <Input aria-label={t("moduleName")} disabled={!editable} value={module.title}
                    onChange={(e) => setCourse({ ...course, modules: course.modules.map((item) => item.id === module.id ? { ...item, title: e.target.value } : item) })} />
                  {editable && <Button type="button" variant="outline" disabled={busy} onClick={() => saveModule(module.id, module.title)}>{t("saveModule")}</Button>}
                </div>
                {module.lessons.map((lesson) => (
                  <div key={lesson.id} className="space-y-2 rounded-lg bg-slate-50 p-3">
                    <Input aria-label={t("lessonName")} disabled={!editable} value={lesson.title}
                      onChange={(e) => setCourse({ ...course, modules: course.modules.map((item) => item.id === module.id ? { ...item, lessons: item.lessons.map((row) => row.id === lesson.id ? { ...row, title: e.target.value } : row) } : item) })} />
                    <Textarea aria-label={t("lessonContent")} disabled={!editable} rows={5} maxLength={30000} value={lesson.content || ""}
                      onChange={(e) => setCourse({ ...course, modules: course.modules.map((item) => item.id === module.id ? { ...item, lessons: item.lessons.map((row) => row.id === lesson.id ? { ...row, content: e.target.value } : row) } : item) })} />
                    {editable && <Button type="button" variant="outline" disabled={busy} onClick={() => saveLesson(module.id, lesson.id, lesson.title, lesson.content || "")}>{t("saveLesson")}</Button>}
                  </div>
                ))}
                {editable && <form onSubmit={(e) => addLesson(e, module.id)} className="space-y-2 border-t pt-3">
                  <div><Label>{t("lessonName")}</Label><Input required maxLength={200} value={lessonDrafts[module.id]?.title || ""} onChange={(e) => setLessonDrafts((all) => ({ ...all, [module.id]: { title: e.target.value, content: all[module.id]?.content || "" } }))} /></div>
                  <div><Label>{t("lessonContent")}</Label><Textarea rows={4} maxLength={30000} value={lessonDrafts[module.id]?.content || ""} onChange={(e) => setLessonDrafts((all) => ({ ...all, [module.id]: { title: all[module.id]?.title || "", content: e.target.value } }))} /></div>
                  <Button disabled={busy}>{t("addLesson")}</Button>
                </form>}
              </section>
            ))}
            {editable && <form onSubmit={addModule} className="flex gap-2 border-t pt-3">
              <Input aria-label={t("moduleName")} required maxLength={160} value={moduleTitle} onChange={(e) => setModuleTitle(e.target.value)} />
              <Button disabled={busy}>{t("addModule")}</Button>
            </form>}
          </Card>

          <Card className="space-y-3">
            <h2 className="font-semibold">{t("courseAssessment")}</h2>
            <p className="text-xs text-slate-600">{t("assessmentAuthoringHelp")}</p>
            <form onSubmit={saveQuiz} className="space-y-4">
              <div><Label>{t("assessmentTitle")}</Label><Input required disabled={!editable} maxLength={200} value={quizDraft.title} onChange={(e) => setQuizDraft({ ...quizDraft, title: e.target.value })} /></div>
              <div><Label>{t("passMarkPercent")}</Label><Input type="number" min={0} max={100} step={1} required disabled={!editable} value={quizDraft.pass_mark} onChange={(e) => setQuizDraft({ ...quizDraft, pass_mark: Number(e.target.value) })} /></div>
              {quizDraft.questions.map((question, questionIndex) => (
                <section key={questionIndex} className="space-y-3 rounded-xl border p-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold">{t("questionNumber").replace("{number}", String(questionIndex + 1))}</h3>
                    <Select disabled={!editable} value={question.type} onChange={(e) => updateQuizQuestion(questionIndex, {
                      type: e.target.value as "mcq" | "multi",
                      correct_answer: e.target.value === "multi" ? [String(question.correct_answer)] : String(Array.isArray(question.correct_answer) ? question.correct_answer[0] || "a" : question.correct_answer),
                    })}>
                      <option value="mcq">{t("singleChoice")}</option><option value="multi">{t("multipleChoice")}</option>
                    </Select>
                  </div>
                  <div><Label>{t("questionPrompt")}</Label><Textarea required disabled={!editable} rows={2} maxLength={2000} value={question.prompt} onChange={(e) => updateQuizQuestion(questionIndex, { prompt: e.target.value })} /></div>
                  <div className="space-y-2">
                    {question.options.map((option, optionIndex) => {
                      const selected = Array.isArray(question.correct_answer)
                        ? question.correct_answer.includes(option.id)
                        : question.correct_answer === option.id;
                      return <div key={option.id} className="flex items-center gap-2">
                        <input aria-label={t("correctAnswer")} type={question.type === "mcq" ? "radio" : "checkbox"}
                          name={`correct-${questionIndex}`} disabled={!editable} checked={selected}
                          onChange={() => {
                            if (question.type === "mcq") updateQuizQuestion(questionIndex, { correct_answer: option.id });
                            else {
                              const current = Array.isArray(question.correct_answer) ? question.correct_answer : [];
                              const next = current.includes(option.id) ? current.filter((id) => id !== option.id) : [...current, option.id];
                              updateQuizQuestion(questionIndex, { correct_answer: next });
                            }
                          }} />
                        <Input required aria-label={t("answerOption").replace("{number}", String(optionIndex + 1))} disabled={!editable} maxLength={500} value={option.text}
                          onChange={(e) => updateQuizQuestion(questionIndex, { options: question.options.map((row) => row.id === option.id ? { ...row, text: e.target.value } : row) })} />
                      </div>;
                    })}
                  </div>
                  <div><Label>{t("questionPoints")}</Label><Input type="number" min={0.1} max={100} step={0.1} required disabled={!editable} value={question.points} onChange={(e) => updateQuizQuestion(questionIndex, { points: Number(e.target.value) })} /></div>
                  {editable && quizDraft.questions.length > 1 && <Button type="button" variant="ghost" disabled={busy} onClick={() => setQuizDraft({ ...quizDraft, questions: quizDraft.questions.filter((_, i) => i !== questionIndex) })}>{t("removeQuestion")}</Button>}
                </section>
              ))}
              {editable && <div className="flex gap-2">
                <Button type="button" variant="outline" disabled={busy || quizDraft.questions.length >= 100} onClick={addQuizQuestion}>{t("addQuestion")}</Button>
                <Button disabled={busy || !quizDraft.title.trim()}>{busy ? t("saving") : t("saveAssessment")}</Button>
              </div>}
            </form>
          </Card>

          <Card className="space-y-3">
            <h2 className="font-semibold">{t("materials")}</h2>
            <form onSubmit={uploadMaterial} className="space-y-3">
              <div><Label>{t("materialName")}</Label><Input required maxLength={200} value={materialName} onChange={(e) => setMaterialName(e.target.value)} /></div>
              <div><Label>{t("choosePdf")}</Label><Input type="file" accept="application/pdf,.pdf" disabled={busy || course.status === "archived"} onChange={(e) => setMaterialFile(e.target.files?.[0] || null)} /></div>
              <Button disabled={busy || !materialFile || course.status === "archived"}>{busy ? t("saving") : t("uploadMaterial")}</Button>
            </form>
            <div className="space-y-2">
              {course.learning_materials.map((material) => (
                <div key={material.id} className="flex items-center justify-between gap-3 rounded-lg border p-3">
                  <div><p className="text-sm font-medium">{material.title}</p><p className="text-xs text-slate-500">{material.is_approved ? t("approved") : t("waitingApproval")}</p></div>
                  {!material.is_approved && <Button type="button" variant="outline" disabled={busy} onClick={() => approveMaterial(material.id)}>{t("approveAndIndex")}</Button>}
                </div>
              ))}
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
