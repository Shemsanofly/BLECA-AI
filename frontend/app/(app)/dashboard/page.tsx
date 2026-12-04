"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { useMe } from "@/lib/me";
import { useT } from "@/lib/i18n";
import { formatDate } from "@/lib/format";
import type { Certificate, MyMentor, ProfileState } from "@/lib/types";
import {
  ArrowRightIcon, AwardIcon, BookIcon, CalendarIcon, CheckIcon, ChevronRightIcon, ClipboardIcon, LayersIcon, LockIcon,
  ShieldIcon, TrophyIcon, UserIcon, UsersIcon,
} from "@/components/icons";
import {
  Avatar, Badge, ButtonLink, Card, EmptyState, ErrorText, PageHeader, PageSkeleton, ProgressBar, ProgressRing, Section, Skeleton, Stat,
} from "@/components/ui";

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
  const today = new Intl.DateTimeFormat(lang === "sw" ? "sw" : "en", { weekday: "long", day: "numeric", month: "long" }).format(new Date());

  useEffect(() => {
    if (!isLearner) return;
    api<ProfileState>("/learner/profile").then(setS).catch((e) => setErr(e.message || t("somethingWrong")));
    api<{ mentor: MyMentor | null }>("/learner/mentor").then((r) => setMentor(r.mentor)).catch(() => setMentor(null));
    api<Certificate[]>("/learner/certificates").then(setCerts).catch(() => {});
  }, [isLearner, t]);

  if (!isLearner) {
    const actions = [
      ...(isStaff ? [
        { href: "/admin/courses", icon: LayersIcon, title: t("courseManagement"), body: t("courseManagementIntro") },
        { href: "/admin/reviews", icon: ClipboardIcon, title: t("reviews"), body: t("reviewsIntro") },
      ] : []),
      ...(me.roles.includes("mentor") ? [{ href: "/mentor", icon: UsersIcon, title: t("myMentees"), body: t("mentorIntro") }] : []),
      ...(isStaff ? [{ href: "/admin", icon: ShieldIcon, title: t("admin"), body: t("overview") }] : []),
    ];
    return (
      <>
        <PageHeader eyebrow={today} title={`${t("welcome")}${firstName ? `, ${firstName}` : ""}`} subtitle={t("staffWelcome")} />
        <Section title={t("quickActions")}>
          <ul className="grid gap-3 sm:grid-cols-2">
            {actions.map((a) => (
              <li key={a.href}>
                <Link href={a.href} className="group flex h-full items-start gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-card transition duration-200 hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-lift">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700 transition-colors group-hover:bg-brand-700 group-hover:text-white"><a.icon size={20} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-slate-900">{a.title}</span>
                    <span className="mt-0.5 block text-sm leading-relaxed text-slate-600">{a.body}</span>
                  </span>
                  <ArrowRightIcon size={18} className="mt-1 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-brand-700" />
                </Link>
              </li>
            ))}
          </ul>
        </Section>
      </>
    );
  }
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

  const lessonsDone = s.courses.reduce((n, c) => n + c.completed_lessons, 0);
  const inProgress = s.courses.filter((c) => c.status !== "completed").length;
  const pctOf = (c: { completed_lessons: number; lesson_count: number }) => c.lesson_count ? Math.round((c.completed_lessons / c.lesson_count) * 100) : 0;

  return (
    <>
      <PageHeader eyebrow={today} title={`${t("welcome")}${firstName ? `, ${firstName}` : ""}`} subtitle={t("journey")} />

      {/* Primary call to action: the single most useful thing to do next. */}
      {doneCount < setupSteps.length && next ? (
        <FocusPanel label={t("nextStep")} title={next.label} href={next.href} cta={t("start")}
          detail={t("stepsDone").replace("{done}", String(doneCount)).replace("{total}", String(setupSteps.length))}
          value={doneCount} max={setupSteps.length} ringLabel={t("progress")} />
      ) : resume ? (
        <FocusPanel label={t("courseInProgress")} title={resume.title} href={`/courses/${resume.id}`} cta={t("continue")}
          detail={t("courseProgress").replace("{done}", String(resume.completed_lessons)).replace("{total}", String(resume.lesson_count))}
          value={resume.completed_lessons} max={resume.lesson_count} ringLabel={t("progress")} />
      ) : (
        <div className="flex items-center gap-4 rounded-2xl border border-sun-200 bg-sun-50 p-5">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sun-400 text-night"><TrophyIcon size={22} /></span>
          <p className="text-[15px] font-medium text-slate-800">{t("allSet")}</p>
        </div>
      )}

      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        <Stat label={t("statInProgress")} value={inProgress} icon={<BookIcon size={18} />} />
        <Stat label={t("statLessonsDone")} value={lessonsDone} icon={<CheckIcon size={18} />} />
        <Stat label={t("statCertificates")} value={certs.length} icon={<AwardIcon size={18} />} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="space-y-6">
        <Section title={t("myCourses")} action={<Link href="/courses" className="rounded text-sm font-semibold text-brand-700 hover:text-brand-800">{t("browseCourses")}</Link>}>
          {s.courses.length === 0 ? (
            <EmptyState icon={<BookIcon />} title={t("myCourses")} body={t("noEnrolledCourses")} action={<ButtonLink href="/courses" variant="outline">{t("browseCourses")}</ButtonLink>} />
          ) : (
            <ul className="space-y-3">{s.courses.map((course) => (
              <li key={course.id}>
                <Link href={`/courses/${course.id}`} className="group flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-card transition duration-200 hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-lift sm:p-5">
                  <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl font-display text-lg font-medium ${course.status === "completed" ? "bg-sun-100 text-sun-800" : "bg-brand-50 text-brand-800"}`} aria-hidden="true">
                    {course.status === "completed" ? <TrophyIcon size={20} /> : course.title.trim().charAt(0).toUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                      <span className="font-semibold text-slate-900">{course.title}</span>
                      <Badge tone={course.status === "completed" ? "sun" : "green"}>
                        {course.status === "completed" ? t("courseCompleted") : t("courseInProgress")}
                      </Badge>
                    </span>
                    <span className="mt-3 flex items-center gap-3">
                      <ProgressBar value={course.completed_lessons} max={course.lesson_count} label={t("progress")} className="flex-1" />
                      <span className="shrink-0 text-xs tabular-nums text-slate-600">{t("courseProgress").replace("{done}", String(course.completed_lessons)).replace("{total}", String(course.lesson_count))}</span>
                    </span>
                  </span>
                  <span className="sr-only">{t("courseDone").replace("{pct}", String(pctOf(course)))}</span>
                </Link>
              </li>
            ))}</ul>
          )}
        </Section>
            <Section title={t("myCertificates")} action={<Link href="/results" className="rounded text-sm font-semibold text-brand-700 hover:text-brand-800">{t("myResults")}</Link>}>
              {certs.length === 0 ? (
                <div className="flex items-start gap-3 rounded-xl border border-dashed border-slate-300 bg-white/60 p-4">
                  <AwardIcon size={20} className="mt-0.5 shrink-0 text-sun-600" />
                  <p className="text-sm leading-relaxed text-slate-600">{t("noCertificates")}</p>
                </div>
              ) : (
                <ul className="space-y-2">{certs.map((c) => (
                  <li key={c.code}>
                    <Link href={`/certificates/${encodeURIComponent(c.code)}`} className="group flex items-center gap-3 rounded-xl border border-sun-200 bg-gradient-to-br from-sun-50 to-white p-4 shadow-card transition duration-200 hover:-translate-y-0.5 hover:shadow-lift">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-sun-400 text-night"><AwardIcon size={20} /></span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">{c.course_title}</span>
                        <span className="block text-xs text-slate-600">{t("issuedOn").replace("{date}", formatDate(c.issued_at, lang))}</span>
                      </span>
                      <ChevronRightIcon size={18} className="shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5" />
                    </Link>
                  </li>
                ))}</ul>
              )}
            </Section>
        </div>

        <div className="space-y-6">
          <Section title={t("journey")}>
            <Card className="!p-2">
              <ol className="relative">
                {steps.map((st, i) => {
                  const isNext = st === next;
                  const inner = (
                    <>
                      <span className={`relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${st.done ? "bg-brand-700 text-white" : isNext ? "bg-white text-brand-800 ring-2 ring-brand-600" : "bg-slate-100 text-slate-500"}`}>
                        {st.done ? <CheckIcon size={14} /> : !st.enabled ? <LockIcon size={12} /> : i + 1}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className={`block text-sm font-medium ${st.done ? "text-slate-500" : st.enabled ? "text-slate-900" : "text-slate-500"}`}>{st.label}</span>
                        {!st.enabled && <span className="block text-xs text-slate-500">{t("lockedStep")}</span>}
                      </span>
                      {st.enabled && (st.done ? <Badge tone="green">{t("done")}</Badge> : <ChevronRightIcon size={18} className="text-slate-400 transition-transform group-hover:translate-x-0.5" />)}
                    </>
                  );
                  return (
                    <li key={st.href}>
                      {st.enabled
                        ? <Link href={st.href} className={`group flex items-center gap-3 rounded-lg px-3 py-2.5 transition-colors hover:bg-slate-50 ${isNext ? "bg-brand-50/70" : ""}`}>{inner}</Link>
                        : <div className="flex items-center gap-3 px-3 py-2.5" aria-disabled="true">{inner}</div>}
                    </li>
                  );
                })}
              </ol>
            </Card>
          </Section>

          <Section title={t("yourMentor")}>
            <Card>
              {mentor === undefined ? <div className="flex items-center gap-3"><Skeleton className="h-10 w-10 rounded-full" /><Skeleton className="h-4 flex-1" /></div> : mentor === null ? (
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500"><UserIcon size={20} /></span>
                  <p className="text-sm leading-relaxed text-slate-600">{t("noMentorYet")}</p>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <Avatar name={mentor.full_name} size={44} />
                    <div className="min-w-0">
                      <p className="font-semibold">{mentor.full_name}</p>
                      {mentor.email && <a href={`mailto:${mentor.email}`} className="text-sm text-brand-700 underline decoration-brand-300 underline-offset-2 hover:decoration-brand-700">{mentor.email}</a>}
                    </div>
                  </div>
                  {mentor.bio && <p className="text-sm leading-relaxed text-slate-700">{mentor.bio}</p>}
                  {mentor.expertise.length > 0 && <div className="flex flex-wrap gap-1.5">{mentor.expertise.map((x) => <Badge key={x} dot={false}>{x}</Badge>)}</div>}
                  {mentor.sessions.length > 0 && (
                    <div className="border-t border-slate-100 pt-3">
                      <p className="eyebrow mb-2">{t("sessions")}</p>
                      <ul className="space-y-2 text-sm">{mentor.sessions.slice(0, 3).map((x) => (
                        <li key={x.id} className="flex gap-2"><CalendarIcon size={16} className="mt-0.5 shrink-0 text-brand-700" /><span><b className="font-semibold">{formatDate(x.scheduled_at, lang, true)}</b>{x.notes && <span className="text-slate-600"> · {x.notes}</span>}</span></li>
                      ))}</ul>
                    </div>
                  )}
                </div>
              )}
            </Card>
          </Section>

        </div>
      </div>
    </>
  );
}

/** The one thing to do next, with progress. Dark so it is the first thing the eye lands on. */
function FocusPanel({ label, title, detail, href, cta, value, max, ringLabel }:
  { label: string; title: string; detail: string; href: string; cta: string; value: number; max: number; ringLabel: string }) {
  return (
    <div className="light-scope relative overflow-hidden rounded-2xl bg-ink p-6 text-white shadow-lift dark:ring-1 dark:ring-white/10 sm:p-7">
      <svg className="pointer-events-none absolute -right-10 bottom-0 h-40 w-[28rem] text-white/[0.07]" viewBox="0 0 400 140" aria-hidden="true">
        <path d="M0 130C80 130 90 70 170 70s90 40 150 40 60-80 80-110" fill="none" stroke="currentColor" strokeWidth="14" strokeLinecap="round" />
      </svg>
      <div className="pointer-events-none absolute -right-10 -top-16 h-48 w-48 rounded-full bg-brand-600/40 blur-3xl" aria-hidden="true" />
      <div className="relative flex items-center gap-6">
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-sun-300">{label}</p>
          <p className="mt-2 font-display text-2xl font-medium leading-tight sm:text-[28px]">{title}</p>
          <p className="mt-1.5 text-sm text-white/70">{detail}</p>
          <Link href={href} className="group mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-white px-4 text-sm font-semibold text-ink shadow-card transition-colors hover:bg-sun-50">
            {cta}<ArrowRightIcon size={16} className="transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>
        <div className="hidden sm:block"><ProgressRing value={value} max={max} label={ringLabel} tone="dark" size={104} stroke={8} /></div>
      </div>
    </div>
  );
}
