"use client";
import { useCallback, useState } from "react";
import { useMe } from "@/lib/me";
import { useT } from "@/lib/i18n";
import { BookIcon, ChevronRightIcon, ClipboardIcon, TrophyIcon, UserIcon } from "@/components/icons";
import { RoleManager } from "@/components/role-manager";
import { ButtonLink, Card, PageHeader, Toast } from "@/components/ui";

export default function Admin() {
  const me = useMe();
  const { t } = useT();
  const [msg, setMsg] = useState("");
  const isAdmin = me.roles.includes("admin");
  const clearMsg = useCallback(() => setMsg(""), []);
  const tools = [
    { href: "/admin/courses", icon: BookIcon, title: t("courseManagement"), body: t("courseManagementIntro") },
    { href: "/admin/reviews", icon: ClipboardIcon, title: t("reviews"), body: t("reviewsIntro") },
    ...(isAdmin ? [
      { href: "/admin/mentoring", icon: UserIcon, title: t("mentoring"), body: t("mentoringIntro") },
      { href: "/admin/certificates", icon: TrophyIcon, title: t("certificates"), body: t("certificatesIntro") },
    ] : []),
  ];

  return (
    <>
      <PageHeader title={t("admin")} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {tools.map((tool) => (
          <Card key={tool.href} className="flex flex-col">
            <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700"><tool.icon /></span>
            <h2 className="font-semibold">{tool.title}</h2>
            <p className="mt-1 flex-1 text-sm text-slate-600">{tool.body}</p>
            <ButtonLink href={tool.href} variant="outline" className="mt-4 self-start">{tool.title}<ChevronRightIcon size={18} /></ButtonLink>
          </Card>
        ))}
      </div>
      {isAdmin && (
        <Card>
          <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700"><UserIcon /></span>
          <h2 className="mb-3 font-semibold">{t("manageRoles")}</h2>
          <RoleManager onMessage={setMsg} />
        </Card>
      )}
      <Toast msg={msg} onDone={clearMsg} />
    </>
  );
}
