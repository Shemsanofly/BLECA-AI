"use client";
import { useEffect, useRef, useState } from "react";
import { api, post } from "@/lib/api";
import { useT } from "@/lib/i18n";
import type { Course, TutorReply } from "@/lib/types";
import { Badge, Button, ErrorText, Input, Select } from "@/components/ui";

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

  useEffect(() => { api<Course[]>("/courses").then((c) => setCourses(c.filter((x) => x.enrolled))).catch(() => {}); }, []);
  useEffect(() => { bottom.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const question = q.trim(); if (!question) return;
    setQ(""); setErr(""); setBusy(true);
    setMsgs((m) => [...m, { role: "user", text: question }]);
    try {
      const r = await post<TutorReply>("/ai/tutor", { question, course_id: courseId || null, conversation_id: convId });
      setConvId(r.conversation_id);
      setMsgs((m) => [...m, { role: "assistant", text: r.answer, grounded: r.grounded, exercise: r.practice_exercise }]);
    } catch (e: any) { setErr(e.message); }
    setBusy(false);
  }

  return (
    <div className="flex flex-col gap-3">
      <h1 className="text-lg font-semibold">{t("tutor")}</h1>
      <Select value={courseId} onChange={(e) => { setCourseId(e.target.value); setConvId(null); setMsgs([]); }}>
        <option value="">{t("allEnrolledMaterials")}</option>
        {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
      </Select>
      {courses.length === 0 && <p className="text-xs text-slate-600">{t("noEnrolledCourses")}</p>}
      <div className="space-y-3">
        {msgs.map((m, i) => (
          <div key={i} className={`max-w-[90%] rounded-2xl p-3 text-sm ${m.role === "user" ? "ml-auto bg-brand-600 text-white" : "bg-white border"}`}>
            <p className="whitespace-pre-wrap">{m.text}</p>
            {m.role === "assistant" && (
              <div className="mt-2 space-y-2">
                <Badge tone={m.grounded ? "green" : "amber"}>{m.grounded ? t("fromMaterials") : t("generalGuidance")}</Badge>
                {m.exercise && <p className="rounded-lg bg-slate-50 p-2 text-xs"><b>{t("practice")}:</b> {m.exercise}</p>}
              </div>
            )}
          </div>
        ))}
        {busy && <p className="text-xs text-slate-500">{t("loading")}</p>}
        <div ref={bottom} />
      </div>
      <ErrorText msg={err} />
      <form onSubmit={send} className="sticky bottom-16 flex gap-2 bg-slate-50 py-2">
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("tutorPlaceholder")} />
        <Button disabled={busy}>{t("ask")}</Button>
      </form>
    </div>
  );
}
