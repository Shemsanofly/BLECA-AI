"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { useMe } from "@/lib/me";
import { useT } from "@/lib/i18n";
import { formatDate } from "@/lib/format";
import type { Certificate, Mentee, MyMentor, ProfileState, ReviewSummary, TutorReview } from "@/lib/types";
import {
  ArrowRightIcon, AwardIcon, BookIcon, CalendarIcon, ChatIcon, ChevronRightIcon, ClipboardIcon, LayersIcon, ShieldIcon,
  TrophyIcon, UserIcon, UsersIcon,
} from "@/components/icons";
import { LearningRoute, type RouteStop } from "@/components/learning-route";
import { Avatar, Badge, ButtonLink, Card, EmptyState, ErrorText, PageSkeleton, ProgressBar, Section, Skeleton } from "@/components/ui";

export default function Dashboard() {
  const me = useMe();
  const isLearner = me.roles.includes("learner");
  return isLearner ? <LearnerDashboard /> : <StaffDashboard />;
}

/** Greeting and today's date, shared by both dashboards. */
function Greeting({ subtitle }: { subtitle?: string }) {
  const me = useMe();
  const { t, lang } = useT();
  const firstName = me.full_name?.split(" ")[0] || "";
  const today = new Intl.DateTimeFormat(lang === "sw" ? "sw" : "en", { weekday: "long", day: "numeric", month: "long" }).format(new Date());
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-1">
      <div className="min-w-0">
        <h1 className="font-display text-[28px] font-medium leading-[1.1] tracking-[-0.01em] text-slate-900 sm:text-[34px]">
          {t("welcome")}{firstName ? `, ${firstName}` : ""}
        </h1>
        {subtitle && <p className="mt-1.5 text-[15px] leading-relaxed text-slate-600">{subtitle}</p>}
      </div>
      <p className="text-sm text-slate-500">{today}</p>
    </div>
  );
}

/** The dark panel at the top of each dashboard: the one place the eye lands first. */
function Panel({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`light-scope relative overflow-hidden rounded-2xl bg-ink text-white shadow-lift dark:ring-1 dark:ring-white/10 ${className}`}>
      <div className="bg-grain pointer-events-none absolute inset-0 opacity-[0.25] invert" aria-hidden="true" />
      <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-sun-500/20 blur-3xl" aria-hidden="true" />
      <div className="pointer-events-none absolute -bottom-28 -left-20 h-72 w-72 rounded-full bg-brand-600/35 blur-3xl" aria-hidden="true" />
      <div className="relative">{children}</div>
    </div>
  );
}

const sectionLink = "rounded text-sm font-semibold text-brand-700 hover:text-brand-800";

/* ------------------------------------------------------------------ learners */

function LearnerDashboard() {
  const { t, lang } = useT();
  const [s, setS] = useState<ProfileState | null>(null);
  const [err, setErr] = useState("");
  const [mentor, setMentor] = useState<MyMentor | null | undefined>(undefined);
  const [certs, setCerts] = useState<Certificate[]>([]);

  useEffect(() => {
    api<ProfileState>("/learner/profile").then(setS).catch((e) => setErr(e.message || t("somethingWrong")));
    api<{ mentor: MyMentor | null }>("/learner/mentor").then((r) => setMentor(r.mentor)).catch(() => setMentor(null));
    api<Certificate[]>("/learner/certificates").then(setCerts).catch(() => {});
  }, [t]);

  if (err) return <ErrorText msg={err} />;
  if (!s) return <PageSkeleton rows={4} />;

  const steps = [
    { key: "profile", label: t("stepProfile"), href: "/onboarding", done: !!s.profile, enabled: true },
    { key: "assessment", label: t("stepAssessment"), href: "/assessment", done: s.assessment_done, enabled: !!s.profile },
    { key: "roadmap", label: t("stepRoadmap"), href: "/roadmap", done: s.has_roadmap, enabled: s.assessment_done },
    { key: "courses", label: t("stepCourses"), href: "/courses", done: s.courses.length > 0, enabled: s.has_roadmap },
  ];
  const doneCount = steps.filter((st) => st.done).length;
  const setupDone = doneCount === steps.length;
  const next = steps.find((st) => st.enabled && !st.done);
  const resume = s.courses.find((c) => c.status !== "completed");
  const lessonsDone = s.courses.reduce((n, c) => n + c.completed_lessons, 0);
  const inProgress = s.courses.filter((c) => c.status !== "completed").length;
  const pctOf = (c: { completed_lessons: number; lesson_count: number }) => c.lesson_count ? Math.round((c.completed_lessons / c.lesson_count) * 100) : 0;

  // The route, top to bottom: the certificate (the sun), then the set-up steps in reverse.
  // "You are here" sits on the next set-up step, or on the courses while one is under way.
  const hereKey = next?.key ?? (resume ? "courses" : null);
  const stops: RouteStop[] = [
    { key: "certificate", title: t("stepCertificate"), href: certs.length ? "/results" : undefined, state: certs.length ? "sun" : "sun-dim", srNote: certs.length ? t("done") : undefined },
    ...[...steps].reverse().map((st): RouteStop => ({
      key: st.key,
      title: st.label,
      href: st.enabled ? st.href : undefined,
      state: st.key === hereKey ? "here" : st.done ? "done" : st.enabled ? "todo" : "locked",
      srNote: st.key === hereKey ? undefined : st.done ? t("done") : !st.enabled ? t("lockedStep") : undefined,
      tag: st.key === hereKey ? t("youAreHere") : undefined,
    })),
  ];

  return (
    <>
      <Greeting />

      <Panel>
        <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(290px,330px)]">
          <div className="flex flex-col p-6 sm:p-7">
            {!setupDone && next ? (
              <Focus label={t("nextStep")} title={next.label}
                detail={t("stepsDone").replace("{done}", String(doneCount)).replace("{total}", String(steps.length))}
                value={doneCount} max={steps.length} href={next.href} cta={t("start")} />
            ) : resume ? (
              <Focus label={t("courseInProgress")} title={resume.title}
                detail={t("courseProgress").replace("{done}", String(resume.completed_lessons)).replace("{total}", String(resume.lesson_count))}
                value={resume.completed_lessons} max={resume.lesson_count} href={`/courses/${resume.id}`} cta={t("continue")}
                secondary={{ href: "/tutor", label: t("stepTutor") }} />
            ) : (
              <div>
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-sun-400 text-night"><TrophyIcon size={22} /></span>
                <p className="mt-4 max-w-md font-display text-2xl font-medium leading-tight sm:text-[28px]">{t("allSet")}</p>
                <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
                  <PanelButton href="/courses">{t("browseCourses")}</PanelButton>
                  <Link href="/tutor" className="rounded text-sm font-semibold text-white/85 underline-offset-4 hover:text-white hover:underline">{t("stepTutor")}</Link>
                </div>
              </div>
            )}

            <dl className="mt-7 grid grid-cols-3 gap-4 border-t border-white/10 pt-5 lg:mt-auto">
              {[
                [t("statInProgress"), inProgress],
                [t("statLessonsDone"), lessonsDone],
                [t("statCertificates"), certs.length],
              ].map(([label, value]) => (
                <div key={label as string} className="flex flex-col-reverse">
                  <dt className="mt-1 text-xs leading-snug text-white/60 sm:text-[13px]">{label}</dt>
                  <dd className="font-display text-[26px] font-medium tabular-nums leading-none sm:text-3xl">{value}</dd>
                </div>
              ))}
            </dl>
          </div>

          {/* The journey. On phones it shows only until set-up is finished, so the panel stays short. */}
          <section aria-labelledby="journey-title"
            className={`border-t border-white/10 px-6 py-5 sm:px-7 lg:block lg:border-l lg:border-t-0 lg:py-6 ${setupDone ? "hidden" : ""}`}>
            <h2 id="journey-title" className="text-[13px] font-medium text-sun-300">{t("journey")}</h2>
            <LearningRoute compact stops={stops} showBodies="never" className="mt-3 h-[260px] lg:h-[clamp(230px,34vh,290px)]" />
          </section>
        </div>
      </Panel>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Section title={t("myCourses")} action={<Link href="/courses" className={sectionLink}>{t("browseCourses")}</Link>}>
          {s.courses.length === 0 ? (
            <EmptyState icon={<BookIcon />} title={t("myCourses")} body={t("noEnrolledCourses")} action={<ButtonLink href="/courses" variant="outline">{t("browseCourses")}</ButtonLink>} />
          ) : (
            <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-card">{s.courses.map((course) => {
              const completed = course.status === "completed";
              return (
                <li key={course.id}>
                  <Link href={`/courses/${course.id}`} className="group flex items-center gap-4 p-4 transition-colors hover:bg-slate-50 sm:px-5">
                    <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl font-display text-lg font-medium ${completed ? "bg-sun-100 text-sun-800" : "bg-brand-50 text-brand-800"}`} aria-hidden="true">
                      {completed ? <TrophyIcon size={20} /> : course.title.trim().charAt(0).toUpperCase()}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                        <span className="font-semibold text-slate-900">{course.title}</span>
                        <Badge tone={completed ? "sun" : "green"}>{completed ? t("courseCompleted") : t("courseInProgress")}</Badge>
                      </span>
                      <span className="mt-2.5 flex items-center gap-3">
                        <ProgressBar value={course.completed_lessons} max={course.lesson_count} label={t("progress")} className="flex-1" />
                        <span className="shrink-0 text-xs tabular-nums text-slate-600">{t("courseProgress").replace("{done}", String(course.completed_lessons)).replace("{total}", String(course.lesson_count))}</span>
                      </span>
                    </span>
                    <span className="sr-only">{t("courseDone").replace("{pct}", String(pctOf(course)))}</span>
                    <ChevronRightIcon size={18} className="shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-brand-700" />
                  </Link>
                </li>
              );
            })}</ul>
          )}
        </Section>

        <div className="space-y-6">
          {s.has_roadmap && (
            <Link href="/tutor" className="group flex items-start gap-3.5 rounded-xl border border-brand-200 bg-brand-50/60 p-4 transition-colors hover:border-brand-300 hover:bg-brand-50">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-700 text-white"><ChatIcon size={20} /></span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-slate-900">{t("tutorEmptyTitle")}</span>
                <span className="mt-0.5 block text-sm leading-relaxed text-slate-600">{t("tutorEmptyBody")}</span>
              </span>
              <ArrowRightIcon size={18} className="mt-1 shrink-0 text-brand-700 transition-transform group-hover:translate-x-0.5" />
            </Link>
          )}

          <Section title={t("myCertificates")} action={<Link href="/results" className={sectionLink}>{t("myResults")}</Link>}>
            {certs.length === 0 ? (
              <div className="flex items-start gap-3 rounded-xl border border-dashed border-slate-300 bg-white/60 p-4">
                <AwardIcon size={20} className="mt-0.5 shrink-0 text-sun-600" />
                <p className="text-sm leading-relaxed text-slate-600">{t("noCertificates")}</p>
              </div>
            ) : (
              <ul className="space-y-2">{certs.map((c) => (
                <li key={c.code}>
                  <Link href={`/certificates/${encodeURIComponent(c.code)}`} className="group flex items-center gap-3 rounded-xl border border-sun-200 bg-gradient-to-br from-sun-50 to-white p-4 shadow-card transition-colors hover:border-sun-300">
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
                      <p className="mb-2 text-[13px] font-medium text-slate-500">{t("sessions")}</p>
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

function PanelButton({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="group inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-white px-4 text-sm font-semibold text-ink shadow-card transition-colors hover:bg-sun-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sun-300 focus-visible:ring-offset-2 focus-visible:ring-offset-ink">
      {children}<ArrowRightIcon size={16} className="transition-transform group-hover:translate-x-0.5" />
    </Link>
  );
}

/** The one thing to do next, with how far along it is. */
function Focus({ label, title, detail, value, max, href, cta, secondary }:
  { label: string; title: string; detail: string; value: number; max: number; href: string; cta: string; secondary?: { href: string; label: string } }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div>
      <p className="text-[13px] font-medium text-sun-300">{label}</p>
      <p className="mt-2 max-w-xl font-display text-[26px] font-medium leading-[1.12] text-balance sm:text-[32px]">{title}</p>
      <div className="mt-4 flex max-w-md items-center gap-3">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/15" role="progressbar" aria-valuemin={0} aria-valuemax={max} aria-valuenow={value} aria-label={detail}>
          <div className="h-full rounded-full bg-sun-400 transition-[width] duration-700 ease-out" style={{ width: `${pct}%` }} />
        </div>
        <span className="shrink-0 text-sm tabular-nums text-white/70">{detail}</span>
      </div>
      <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
        <PanelButton href={href}>{cta}</PanelButton>
        {secondary && <Link href={secondary.href} className="rounded text-sm font-semibold text-white/85 underline-offset-4 hover:text-white hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sun-300">{secondary.label}</Link>}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ staff and mentors */

function StaffDashboard() {
  const me = useMe();
  const { t } = useT();
  const isStaff = me.roles.includes("admin") || me.roles.includes("instructor");
  const isMentor = me.roles.includes("mentor");
  const [pending, setPending] = useState<number | null>(null);
  const [unhelpful, setUnhelpful] = useState<number | null>(null);
  const [mentees, setMentees] = useState<number | null>(null);

  useEffect(() => {
    // Each figure loads on its own; a failure just leaves a dash.
    if (isStaff) {
      api<ReviewSummary[]>("/reviews/attempts?status=pending").then((r) => setPending(r.length)).catch(() => {});
      api<TutorReview>("/tutor/review?filter=unhelpful").then((r) => setUnhelpful(r.summary.unhelpful)).catch(() => {});
    }
    if (isMentor) api<Mentee[]>("/mentor/mentees").then((r) => setMentees(r.length)).catch(() => {});
  }, [isStaff, isMentor]);

  const figures = [
    ...(isStaff ? [
      { href: "/admin/reviews", label: t("statPendingReviews"), value: pending },
      { href: "/admin/tutor-answers", label: t("statUnhelpful"), value: unhelpful },
    ] : []),
    ...(isMentor ? [{ href: "/mentor", label: t("mentees"), value: mentees }] : []),
  ];
  const loaded = figures.every((f) => f.value !== null);
  const waiting = figures.some((f) => f.href !== "/mentor" && (f.value ?? 0) > 0);

  const actions = [
    ...(isStaff ? [
      { href: "/admin/courses", icon: LayersIcon, title: t("courseManagement"), body: t("courseManagementIntro") },
      { href: "/admin/reviews", icon: ClipboardIcon, title: t("reviews"), body: t("reviewsIntro") },
      { href: "/admin/tutor-answers", icon: ChatIcon, title: t("tutorAnswers"), body: t("tutorAnswersTool") },
    ] : []),
    ...(isMentor ? [{ href: "/mentor", icon: UsersIcon, title: t("myMentees"), body: t("mentorIntro") }] : []),
    ...(isStaff ? [{ href: "/admin", icon: ShieldIcon, title: t("overview"), body: t("adminIntro") }] : []),
  ];

  return (
    <>
      <Greeting subtitle={t("staffWelcome")} />

      {figures.length > 0 && (
        <Panel>
          <section aria-labelledby="waiting-title" className="p-6 sm:p-7">
            <h2 id="waiting-title" className="text-[13px] font-medium text-sun-300">{t("attentionTitle")}</h2>
            <ul className={`mt-4 grid gap-3 ${figures.length > 2 ? "sm:grid-cols-3" : figures.length === 2 ? "sm:grid-cols-2" : "sm:max-w-sm"}`}>
              {figures.map((f) => (
                <li key={f.href}>
                  <Link href={f.href} className="group flex h-full items-end justify-between gap-4 rounded-xl border border-white/10 bg-white/[0.05] p-5 transition-colors hover:border-white/20 hover:bg-white/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sun-300">
                    <span>
                      <span className={`block font-display text-[40px] font-medium tabular-nums leading-none ${f.value ? "text-white" : "text-white/50"}`}>{f.value ?? "—"}</span>
                      <span className="mt-2 block text-sm text-white/70">{f.label}</span>
                    </span>
                    <ArrowRightIcon size={18} className="mb-1 shrink-0 text-white/40 transition-transform group-hover:translate-x-0.5 group-hover:text-sun-300" />
                  </Link>
                </li>
              ))}
            </ul>
            {loaded && !waiting && isStaff && <p className="mt-4 text-sm text-white/70">{t("nothingWaiting")}</p>}
          </section>
        </Panel>
      )}

      <Section title={t("quickActions")}>
        <ul className="grid gap-px overflow-hidden rounded-xl border border-slate-200 bg-slate-200/70 shadow-card sm:grid-cols-2 sm:[&>li:last-child:nth-child(odd)]:col-span-2">
          {actions.map((a) => (
            <li key={a.href + a.title} className="bg-white">
              <Link href={a.href} className="group flex h-full items-start gap-4 p-5 transition-colors hover:bg-slate-50">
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
