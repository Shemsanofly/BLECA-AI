"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { useMe } from "@/lib/me";
import { useT } from "@/lib/i18n";
import type { ProfileState } from "@/lib/types";
import { Badge, Card } from "@/components/ui";

export default function Dashboard() {
  const me = useMe();
  const { t } = useT();
  const [s, setS] = useState<ProfileState | null>(null);
  const isLearner = me.roles.includes("learner");

  useEffect(() => { if (isLearner) api<ProfileState>("/learner/profile").then(setS).catch(() => {}); }, [isLearner]);

  if (!isLearner) return (
    <Card><h1 className="text-lg font-semibold">{t("welcome")}, {me.full_name}</h1>
      <p className="mt-1 text-sm text-slate-600">{t("staffRoles").replace("{roles}", me.roles.join(", "))}</p></Card>
  );
  if (!s) return <p className="text-sm text-slate-500">{t("loading")}</p>;

  const steps = [
    { label: t("stepProfile"), href: "/onboarding", done: !!s.profile, enabled: true },
    { label: t("stepAssessment"), href: "/assessment", done: s.assessment_done, enabled: !!s.profile },
    { label: t("stepRoadmap"), href: "/roadmap", done: s.has_roadmap, enabled: s.assessment_done },
    { label: t("stepCourses"), href: "/courses", done: false, enabled: s.has_roadmap },
    { label: t("stepTutor"), href: "/tutor", done: false, enabled: s.has_roadmap },
  ];
  return (
    <>
      <h1 className="text-xl font-bold">{t("welcome")}, {me.full_name?.split(" ")[0]} 👋</h1>
      <h2 className="text-sm font-medium text-slate-600">{t("journey")}</h2>
      {s.courses.length > 0 && <section className="space-y-3">
        <h2 className="font-semibold">{t("myCourses")}</h2>
        {s.courses.map((course) => {
          const pct = course.lesson_count ? Math.round(course.completed_lessons / course.lesson_count * 100) : 0;
          return <Card key={course.id} className="space-y-2">
            <div className="flex items-center justify-between gap-3">
              <Link href={`/courses/${course.id}`} className="text-sm font-semibold text-brand-700 underline">{course.title}</Link>
              <Badge tone={course.status === "completed" ? "green" : "amber"}>{course.status === "completed" ? t("courseCompleted") : t("courseInProgress")}</Badge>
            </div>
            <p className="text-xs text-slate-600">{t("courseProgress").replace("{done}", String(course.completed_lessons)).replace("{total}", String(course.lesson_count))}</p>
            <div className="h-2 rounded-full bg-slate-100" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={t("progress")}>
              <div className="h-2 rounded-full bg-brand-500" style={{ width: `${pct}%` }} />
            </div>
          </Card>;
        })}
      </section>}
      <div className="space-y-3">
        {steps.map((st, i) => (
          <Card key={i} className={`flex items-center justify-between ${st.enabled ? "" : "opacity-50"}`}>
            <div className="flex items-center gap-3">
              <span className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-semibold ${st.done ? "bg-brand-600 text-white" : "bg-slate-100"}`}>
                {st.done ? "✓" : i + 1}
              </span>
              <span className="text-sm font-medium">{st.label}</span>
            </div>
            {st.enabled ? (
              <Link href={st.href}>{st.done ? <Badge tone="green">{t("done")}</Badge> : <Badge tone="amber">{t("start")}</Badge>}</Link>
            ) : null}
          </Card>
        ))}
      </div>
    </>
  );
}
