"use client";
import { useCallback, useState } from "react";
import { post } from "@/lib/api";
import { useMe } from "@/lib/me";
import { useT } from "@/lib/i18n";
import { BookIcon, ChevronRightIcon, UserIcon } from "@/components/icons";
import { Button, ButtonLink, Card, ErrorText, Field, Input, PageHeader, Select, Toast } from "@/components/ui";

export default function Admin() {
  const me = useMe();
  const { t } = useT();
  const [userId, setUserId] = useState("");
  const [role, setRole] = useState("mentor");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const isAdmin = me.roles.includes("admin");
  const clearMsg = useCallback(() => setMsg(""), []);

  async function assign(e: React.FormEvent) {
    e.preventDefault();
    setMsg(""); setErr(""); setBusy(true);
    try { await post("/admin/roles", { user_id: userId.trim(), role }); setMsg(t("roleAssigned")); setUserId(""); }
    catch (e: any) { setErr(e.message || t("somethingWrong")); }
    setBusy(false);
  }

  return (
    <>
      <PageHeader title={t("admin")} />
      <div className="grid gap-4 md:grid-cols-2">
        <Card className="flex flex-col">
          <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700"><BookIcon /></span>
          <h2 className="font-semibold">{t("courseManagement")}</h2>
          <p className="mt-1 flex-1 text-sm text-slate-600">{t("courseManagementIntro")}</p>
          <ButtonLink href="/admin/courses" className="mt-4 self-start">{t("courseManagement")}<ChevronRightIcon size={18} /></ButtonLink>
        </Card>
        {isAdmin && (
          <Card>
            <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700"><UserIcon /></span>
            <h2 className="mb-3 font-semibold">{t("assignRole")}</h2>
            <form onSubmit={assign} className="space-y-3">
              <Field label={t("userId")}><Input required value={userId} onChange={(e) => setUserId(e.target.value)} className="font-mono text-sm" /></Field>
              <Field label={t("role")}>
                <Select value={role} onChange={(e) => setRole(e.target.value)}>
                  <option value="mentor">{t("roleMentor")}</option>
                  <option value="instructor">{t("roleInstructor")}</option>
                  <option value="learner">{t("roleLearner")}</option>
                  <option value="admin">{t("roleAdmin")}</option>
                </Select>
              </Field>
              <ErrorText msg={err} />
              <Button disabled={!userId.trim()} loading={busy}>{t("assignRole")}</Button>
            </form>
          </Card>
        )}
      </div>
      <Toast msg={msg} onDone={clearMsg} />
    </>
  );
}
