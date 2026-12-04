"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { useMe } from "@/lib/me";
import { useT } from "@/lib/i18n";
import type { Certificate, ManagedCourse, Mentorship, ReviewSummary, TutorReview } from "@/lib/types";
import { ArrowRightIcon, AwardIcon, ChatIcon, ClipboardIcon, LayersIcon, UsersIcon } from "@/components/icons";
import { RoleManager } from "@/components/role-manager";
import { Badge, Card, PageHeader, Section, Stat, Toast } from "@/components/ui";

export default function Admin() {
  const me = useMe();
  const { t } = useT();
  const [msg, setMsg] = useState("");
  const isAdmin = me.roles.includes("admin");
  const clearMsg = useCallback(() => setMsg(""), []);
  const [pending, setPending] = useState<number | null>(null);
  const [courses, setCourses] = useState<ManagedCourse[] | null>(null);
  const [mentorships, setMentorships] = useState<number | null>(null);
  const [certs, setCerts] = useState<number | null>(null);
  const [unhelpful, setUnhelpful] = useState<number | null>(null);

  useEffect(() => {
    // Each figure loads on its own; a failure just leaves a dash.
    api<ReviewSummary[]>("/reviews/attempts?status=pending").then((r) => setPending(r.length)).catch(() => {});
    api<ManagedCourse[]>("/admin/courses").then(setCourses).catch(() => {});
    api<TutorReview>("/tutor/review?filter=unhelpful").then((r) => setUnhelpful(r.summary.unhelpful)).catch(() => {});
    if (isAdmin) {
      api<Mentorship[]>("/admin/mentoring/assignments").then((r) => setMentorships(r.length)).catch(() => {});
      api<Certificate[]>("/admin/certificates").then((r) => setCerts(r.filter((c) => c.status === "issued").length)).catch(() => {});
    }
  }, [isAdmin]);

  const n = (v: number | null | undefined) => (v === null || v === undefined ? "—" : v);
  const drafts = courses?.filter((c) => c.status === "draft").length;
  const published = courses?.filter((c) => c.status === "published").length;

  const tools = [
    { href: "/admin/reviews", icon: ClipboardIcon, title: t("reviews"), body: t("reviewsIntro"), count: pending },
    { href: "/admin/courses", icon: LayersIcon, title: t("courseManagement"), body: t("courseManagementIntro"), count: null },
    { href: "/admin/tutor-answers", icon: ChatIcon, title: t("tutorAnswers"), body: t("tutorAnswersTool"), count: unhelpful },
    ...(isAdmin ? [
      { href: "/admin/mentoring", icon: UsersIcon, title: t("mentoring"), body: t("mentoringIntro"), count: null },
      { href: "/admin/certificates", icon: AwardIcon, title: t("certificates"), body: t("certificatesIntro"), count: null },
    ] : []),
  ];

  return (
    <>
      <PageHeader eyebrow={t("navManage")} title={t("overview")} subtitle={t("adminIntro")} />

      <div className={`grid grid-cols-2 gap-3 sm:gap-4 ${isAdmin ? "lg:grid-cols-5" : "lg:grid-cols-3"}`}>
        <Stat label={t("statPendingReviews")} value={n(pending)} icon={<ClipboardIcon size={18} />}
          className={pending ? "border-sun-300 bg-sun-50/60" : ""} />
        <Stat label={t("statDrafts")} value={n(drafts)} icon={<LayersIcon size={18} />} />
        <Stat label={t("statPublished")} value={n(published)} icon={<LayersIcon size={18} />} />
        {isAdmin && <Stat label={t("statMentorships")} value={n(mentorships)} icon={<UsersIcon size={18} />} />}
        {isAdmin && <Stat label={t("statCertsIssued")} value={n(certs)} icon={<AwardIcon size={18} />} className="max-lg:hidden" />}
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <Section title={t("tools")}>
          <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-card">
            {tools.map((tool) => (
              <li key={tool.href}>
                <Link href={tool.href} className="group flex items-center gap-4 p-4 transition-colors hover:bg-slate-50 sm:px-5">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700 transition-colors group-hover:bg-brand-700 group-hover:text-white"><tool.icon size={20} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2 font-semibold text-slate-900">
                      {tool.title}
                      {!!tool.count && <Badge tone="sun">{tool.count} <span className="sr-only">{t("needsAttention")}</span></Badge>}
                    </span>
                    <span className="mt-0.5 block text-sm leading-relaxed text-slate-600">{tool.body}</span>
                  </span>
                  <ArrowRightIcon size={18} className="shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-brand-700" />
                </Link>
              </li>
            ))}
          </ul>
        </Section>
        {isAdmin && (
          <Section title={t("manageRoles")}>
            <Card><RoleManager onMessage={setMsg} /></Card>
          </Section>
        )}
      </div>
      <Toast msg={msg} onDone={clearMsg} />
    </>
  );
}
