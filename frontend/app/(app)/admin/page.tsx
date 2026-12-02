"use client";
import { useState } from "react";
import Link from "next/link";
import { post } from "@/lib/api";
import { useMe } from "@/lib/me";
import { useT } from "@/lib/i18n";
import { Button, Card, ErrorText, Input, Label, Select } from "@/components/ui";

export default function Admin() {
  const me = useMe();
  const { t } = useT();
  const [userId, setUserId] = useState("");
  const [role, setRole] = useState("mentor");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const isAdmin = me.roles.includes("admin");

  async function run(fn: () => Promise<string>) {
    setMsg(""); setErr("");
    try { setMsg(await fn()); } catch (e: any) { setErr(e.message); }
  }

  return (
    <>
      <h1 className="text-lg font-semibold">{t("admin")}</h1>
      <Card>
        <h2 className="text-sm font-semibold">{t("courseManagement")}</h2>
        <p className="mt-1 text-xs text-slate-600">{t("courseManagementIntro")}</p>
        <Link className="mt-3 inline-flex rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-medium text-white" href="/admin/courses">
          {t("courseManagement")}
        </Link>
      </Card>
      {isAdmin && (
        <Card className="space-y-3">
          <h2 className="text-sm font-semibold">{t("assignRole")}</h2>
          <div><Label>{t("userId")}</Label><Input value={userId} onChange={(e) => setUserId(e.target.value)} /></div>
          <div><Label>{t("role")}</Label>
            <Select value={role} onChange={(e) => setRole(e.target.value)}>
              <option value="mentor">{t("roleMentor")}</option>
              <option value="instructor">{t("roleInstructor")}</option>
              <option value="learner">{t("roleLearner")}</option>
              <option value="admin">{t("roleAdmin")}</option>
            </Select></div>
          <Button disabled={!userId} onClick={() => run(async () => { await post("/admin/roles", { user_id: userId, role }); return t("roleAssigned"); })}>{t("assignRole")}</Button>
        </Card>
      )}
      {msg && <p className="rounded-lg bg-brand-50 p-3 text-sm text-brand-700">{msg}</p>}
      <ErrorText msg={err} />
    </>
  );
}
