"use client";
import { useCallback, useState } from "react";
import { useMe } from "@/lib/me";
import { useT } from "@/lib/i18n";
import { BookIcon, ChevronRightIcon, UserIcon } from "@/components/icons";
import { RoleManager } from "@/components/role-manager";
import { ButtonLink, Card, PageHeader, Toast } from "@/components/ui";

export default function Admin() {
  const me = useMe();
  const { t } = useT();
  const [msg, setMsg] = useState("");
  const isAdmin = me.roles.includes("admin");
  const clearMsg = useCallback(() => setMsg(""), []);

  return (
    <>
      <PageHeader title={t("admin")} />
      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="flex flex-col lg:col-span-2 lg:self-start">
          <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700"><BookIcon /></span>
          <h2 className="font-semibold">{t("courseManagement")}</h2>
          <p className="mt-1 flex-1 text-sm text-slate-600">{t("courseManagementIntro")}</p>
          <ButtonLink href="/admin/courses" className="mt-4 self-start">{t("courseManagement")}<ChevronRightIcon size={18} /></ButtonLink>
        </Card>
        {isAdmin && (
          <Card className="lg:col-span-3">
            <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700"><UserIcon /></span>
            <h2 className="mb-3 font-semibold">{t("manageRoles")}</h2>
            <RoleManager onMessage={setMsg} />
          </Card>
        )}
      </div>
      <Toast msg={msg} onDone={clearMsg} />
    </>
  );
}
