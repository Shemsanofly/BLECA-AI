"use client";
import { useEffect, useState } from "react";
import { api, post } from "@/lib/api";
import Link from "next/link";
import { useT } from "@/lib/i18n";
import type { Course } from "@/lib/types";
import { Badge, Button, Card, ErrorText } from "@/components/ui";

export default function Courses() {
  const { t } = useT();
  const [courses, setCourses] = useState<Course[] | null>(null);
  const [err, setErr] = useState("");
  const load = () => api<Course[]>("/courses").then(setCourses).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, []);

  async function enroll(id: string) {
    try { await post(`/courses/${id}/enroll`); await load(); } catch (e: any) { setErr(e.message); }
  }
  if (!courses) return <><ErrorText msg={err} /><p className="text-sm text-slate-500">{t("loading")}</p></>;
  return (
    <>
      <h1 className="text-lg font-semibold">{t("courses")}</h1>
      <ErrorText msg={err} />
      {courses.map((c) => (
        <Card key={c.id} className="flex items-center justify-between gap-3">
          <div>
            {c.enrolled
              ? <Link className="text-sm font-semibold text-brand-700 underline" href={`/courses/${c.id}`}>{c.title}</Link>
              : <p className="text-sm font-semibold">{c.title}</p>}
            <p className="text-xs text-slate-600">{c.description}</p>
            {c.level && <Badge>{c.level}</Badge>}
          </div>
          <Button variant={c.enrolled ? "ghost" : "outline"} className="shrink-0" disabled={c.enrolled} onClick={() => enroll(c.id)}>
            {c.enrolled ? t("enrolled") : t("enroll")}
          </Button>
        </Card>
      ))}
    </>
  );
}
