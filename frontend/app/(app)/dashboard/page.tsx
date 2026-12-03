"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { useMe } from "@/lib/me";
import { useT } from "@/lib/i18n";
import { formatDate } from "@/lib/format";
import type { Certificate, MyMentor, ProfileState } from "@/lib/types";
import { CheckIcon, ChevronRightIcon, ClipboardIcon, LockIcon, ShieldIcon, TrophyIcon, UserIcon } from "@/components/icons";
import { Badge, ButtonLink, Card, ErrorText, PageHeader, PageSkeleton, ProgressBar } from "@/components/ui";

export default function Dashboard() {
  const me = useMe();
  const { t, lang } = useT();
  const [s, setS] = useState<ProfileState | null>(null);
  const [err, setErr] = useState("");
  const isLearner = me.roles.includes("learner");
  const isStaff = me.roles.includes("admin") || me.roles.includes("instructor");
  const [mentor, setMentor] = useState<MyMentor | null | undefined>(undefined);
  const [certs, setCerts] = useState<Certificate[]>([]);
  const firstName = me.full_name?.split(" ")[0] || "";

  useEffect(() => {
    if (!isLearner) return;
    api<ProfileState>("/learner/profile").then(setS).catch((e) => setErr(e.message || t("somethingWrong")));
    api<{ mentor: MyMentor | null }>("/learner/mentor").then((r) => setMentor(r.mentor)).catch(() => setMentor(null));
    api<Certificate[]>("/learner/certificates").then(setCerts).catch(() => {});
  }, [isLearner, t]);

  if (!isLearner) return (
    <>
      <PageHeader title={`${t("welcome")}, ${firstName}`} />
      <div className="grid gap-4 md:grid-cols-2">
        {isStaff && <Card className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700"><ShieldIcon /></span>
            <div><p className="font-semibold">{t("admin")}</p><p className="text-sm text-slate-600">{t("courseManagementIntro")}</p></div>
          </div>
          <ButtonLink href="/admin">{t("admin")}</ButtonLink>
        </Card>}
        {me.roles.includes("mentor") && <Card className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700"><UserIcon /></span>
            <p className="font-semibold">{t("myMentees")}</p>
          </div>
          <ButtonLink href="/mentor">{t("myMentees")}</ButtonLink>
        </Card>}
      </div>
    </>
  );
  if (err) return <ErrorText msg={err} />;
  if (!s) return <PageSkeleton rows={4} />;

  const steps = [
    { label: t("stepProfile"), href: "/onboarding", done: !!s.profile, enabled: true },
    { label: t("stepAssessment"), href: "/assessment", done: s.assessment_done, enabled: !!s.profile },
    { label: t("stepRoadmap"), href: "/roadmap", done: s.has_roadmap, enabled: s.assessment_done },
    { label: t("stepCourses"), href: "/courses", done: s.courses.length > 0, enabled: s.has_roadmap },
    { label: t("stepTutor"), href: "/tutor", done: false, enabled: s.has_roadmap },
  ];
  const setupSteps = steps.slice(0, 4);
  const doneCount = setupSteps.filter((st) => st.done).length;
  const next = steps.find((st) => st.enabled && !st.done);
  const resume = s.courses.find((c) => c.status !== "completed");

  return (
    <>
      <PageHeader title={<>{t("welcome")}{firstName ? `, ${firstName}` : ""} 👋</>} subtitle={t("journey")} />

      {/* Primary call to action: the single most useful thing to do next. */}
      {doneCount < setupSteps.length && next ? (
        <div className="rounded-2xl bg-gradient-to-br from-brand-700 to-brand-900 p-5 text-white shadow-md sm:p-6">
          <p className="text-xs font-semibold uppercase tracking-wide text-brand-100">{t("nextStep")}</p>
          <p className="mt-1 text-xl font-bold">{next.label}</p>
          <div className="mt-3 flex items-center gap-3">
            <ProgressBar value={doneCount} max={setupSteps.length} label={t("progress")} className="flex-1 bg-white/20 [&>div]:from-white [&>div]:to-white" />
            <span className="shrink-0 text-xs text-brand-100">{t("stepsDone").replace("{done}", String(doneCount)).replace("{total}", String(setupSteps.length))}</span>
          </div>
          <Link href={next.href} className="mt-4 inline-flex min-h-[44px] items-center gap-1 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-brand-800 shadow-sm hover:bg-brand-50">
            {t("start")}<ChevronRightIcon size={18} />
          </Link>
        </div>
      ) : resume ? (
        <div className="rounded-2xl bg-gradient-to-br from-brand-700 to-brand-900 p-5 text-white shadow-md sm:p-6">
          <p className="text-xs font-semibold uppercase tracking-wide text-brand-100">{t("courseInProgress")}</p>
          <p className="mt-1 text-xl font-bold">{resume.title}</p>
          <p className="mt-1 text-sm text-brand-100">{t("courseProgress").replace("{done}", String(resume.completed_lessons)).replace("{total}", String(resume.lesson_count))}</p>
          <Link href={`/courses/${resume.id}`} className="mt-4 inline-flex min-h-[44px] items-center gap-1 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-brand-800 shadow-sm hover:bg-brand-50">
            {t("continue")}<ChevronRightIcon size={18} />
          </Link>
        </div>
      ) : (
        <div className="flex items-center gap-3 rounded-2xl border border-brand-200 bg-brand-50 p-4">
          <TrophyIcon className="shrink-0 text-brand-700" />
          <p className="text-sm text-brand-900">{t("allSet")}</p>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-5">
        <section className="space-y-3 lg:col-span-3">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">{t("myCourses")}</h2>
            <Link href="/courses" className="text-sm font-medium text-brand-700 hover:underline">{t("browseCourses")}</Link>
          </div>
          {s.courses.length === 0 ? (
            <Card><p className="text-sm text-slate-600">{t("noEnrolledCourses")}</p></Card>
          ) : s.courses.map((course) => (
            <Link key={course.id} href={`/courses/${course.id}`} className="block rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-md">
              <div className="flex items-center justify-between gap-3">
                <p className="font-semibold text-slate-900">{course.title}</p>
                <Badge tone={course.status === "completed" ? "green" : "amber"}>
                  {course.status === "completed" && <CheckIcon size={14} />}
                  {course.status === "completed" ? t("courseCompleted") : t("courseInProgress")}
                </Badge>
              </div>
              <div className="mt-3 flex items-center gap-3">
                <ProgressBar value={course.completed_lessons} max={course.lesson_count} label={t("progress")} className="flex-1" />
                <span className="shrink-0 text-xs text-slate-600">{t("courseProgress").replace("{done}", String(course.completed_lessons)).replace("{total}", String(course.lesson_count))}</span>
              </div>
            </Link>
          ))}
        </section>

        <section className="space-y-3 lg:col-span-2">
          <h2 className="font-semibold">{t("journey")}</h2>
          <Card className="p-2 sm:p-2">
            <ol>
              {steps.map((st, i) => {
                const isNext = st === next;
                const inner = (
                  <>
                    <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${st.done ? "bg-brand-700 text-white" : isNext ? "bg-brand-100 text-brand-800 ring-2 ring-brand-500" : "bg-slate-100 text-slate-500"}`}>
                      {st.done ? <CheckIcon size={16} /> : !st.enabled ? <LockIcon size={14} /> : i + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={`block text-sm font-medium ${st.enabled ? "text-slate-900" : "text-slate-500"}`}>{st.label}</span>
                      {!st.enabled && <span className="block text-xs text-slate-500">{t("lockedStep")}</span>}
                    </span>
                    {st.enabled && (st.done ? <Badge tone="green">{t("done")}</Badge> : <ChevronRightIcon size={18} className="text-slate-400" />)}
                  </>
                );
                return (
                  <li key={st.href}>
                    {st.enabled
                      ? <Link href={st.href} className={`flex items-center gap-3 rounded-xl p-3 hover:bg-slate-50 ${isNext ? "bg-brand-50/60" : ""}`}>{inner}</Link>
                      : <div className="flex items-center gap-3 p-3" aria-disabled="true">{inner}</div>}
                  </li>
                );
              })}
            </ol>
          </Card>

          <h2 className="pt-2 font-semibold">{t("yourMentor")}</h2>
          <Card>
            {mentor === undefined ? <p className="text-sm text-slate-500">{t("loading")}</p> : mentor === null ? (
              <p className="text-sm text-slate-600">{t("noMentorYet")}</p>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-100 text-brand-800"><UserIcon size={20} /></span>
                  <div className="min-w-0">
                    <p className="font-semibold">{mentor.full_name}</p>
                    {mentor.email && <a href={`mailto:${mentor.email}`} className="text-sm text-brand-700 underline">{mentor.email}</a>}
                  </div>
                </div>
                {mentor.bio && <p className="text-sm text-slate-700">{mentor.bio}</p>}
                {mentor.expertise.length > 0 && <div className="flex flex-wrap gap-1">{mentor.expertise.map((x) => <Badge key={x}>{x}</Badge>)}</div>}
                {mentor.sessions.length > 0 && (
                  <div className="border-t border-slate-100 pt-2">
                    <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">{t("sessions")}</p>
                    <ul className="space-y-1 text-sm">{mentor.sessions.slice(0, 3).map((x) => (
                      <li key={x.id}><b>{formatDate(x.scheduled_at, lang, true)}</b>{x.notes && <span className="text-slate-600"> · {x.notes}</span>}</li>
                    ))}</ul>
                  </div>
                )}
              </div>
            )}
          </Card>

          <Link href="/results" className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-md">
            <ClipboardIcon className="shrink-0 text-brand-700" />
            <span className="flex-1 font-semibold">{t("myResults")}</span>
            <ChevronRightIcon size={18} className="shrink-0 text-slate-400" />
          </Link>

          <h2 className="pt-2 font-semibold">{t("myCertificates")}</h2>
          {certs.length === 0 ? <Card><p className="text-sm text-slate-600">{t("noCertificates")}</p></Card> : (
            <ul className="space-y-2">{certs.map((c) => (
              <li key={c.code}>
                <Link href={`/certificates/${encodeURIComponent(c.code)}`} className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-md">
                  <TrophyIcon className="shrink-0 text-brand-700" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{c.course_title}</span>
                    <span className="block text-xs text-slate-600">{t("issuedOn").replace("{date}", formatDate(c.issued_at, lang))}</span>
                  </span>
                  <ChevronRightIcon size={18} className="shrink-0 text-slate-400" />
                </Link>
              </li>
            ))}</ul>
          )}
        </section>
      </div>
    </>
  );
}
