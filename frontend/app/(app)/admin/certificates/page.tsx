"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { api, post } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { useMe } from "@/lib/me";
import { useT } from "@/lib/i18n";
import type { Certificate } from "@/lib/types";
import { TrophyIcon } from "@/components/icons";
import { Badge, Button, Card, EmptyState, ErrorText, PageHeader, PageSkeleton, Toast, BackLink } from "@/components/ui";
import { useConfirm } from "@/components/confirm";

export default function CertificatesAdminPage() {
  const me = useMe();
  const { t, lang } = useT();
  const confirm = useConfirm();
  const [items, setItems] = useState<Certificate[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const clearMsg = useCallback(() => setMsg(""), []);

  useEffect(() => { api<Certificate[]>("/admin/certificates").then(setItems).catch((e) => setErr(e.message)); }, []);

  async function toggle(c: Certificate) {
    const revoking = c.status === "issued";
    if (revoking && !(await confirm({ title: t("revokeConfirm").replace("{code}", c.code), destructive: true, confirmLabel: t("revoke") }))) return;
    setBusy(c.code); setErr("");
    try {
      const updated = await post<Certificate>(`/admin/certificates/${encodeURIComponent(c.code)}/${revoking ? "revoke" : "reinstate"}`);
      setItems((list) => (list || []).map((x) => (x.code === c.code ? updated : x)));
      setMsg(t(revoking ? "certificateRevokedMsg" : "certificateReinstated"));
    } catch (e: any) { setErr(e.message); }
    setBusy(null);
  }

  if (!me.roles.includes("admin")) return <Card><p className="text-sm">{t("managerNotAuthorized")}</p></Card>;
  return (
    <>
      <BackLink href="/admin">{t("admin")}</BackLink>
      <PageHeader title={t("certificates")} subtitle={t("certificatesIntro")} />
      <Toast msg={msg} onDone={clearMsg} />
      <ErrorText msg={err} />
      {items === null ? (!err && <PageSkeleton rows={2} />) : items.length === 0 ? <EmptyState icon={<TrophyIcon />} title={t("noCertificates")} /> : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-card">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-600">
              <tr><th scope="col" className="p-3">{t("learner")}</th><th scope="col" className="p-3">{t("course")}</th>
                <th scope="col" className="p-3">{t("issued")}</th><th scope="col" className="p-3">{t("certificateCode")}</th>
                <th scope="col" className="p-3">{t("status")}</th><th scope="col" className="p-3"><span className="sr-only">{t("revoke")}</span></th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((c) => (
                <tr key={c.code}>
                  <td className="p-3 font-medium">{c.learner_name}</td>
                  <td className="p-3">{c.course_title}</td>
                  <td className="whitespace-nowrap p-3">{formatDate(c.issued_at, lang)}</td>
                  <td className="whitespace-nowrap p-3 font-mono text-xs"><Link className="text-brand-700 underline" href={`/verify/${encodeURIComponent(c.code)}`}>{c.code}</Link></td>
                  <td className="p-3"><Badge tone={c.status === "issued" ? "green" : "red"}>{c.status === "issued" ? t("issued") : t("revoked")}</Badge></td>
                  <td className="p-3 text-right">
                    <Button size="sm" variant={c.status === "issued" ? "danger" : "outline"} loading={busy === c.code} disabled={!!busy} onClick={() => toggle(c)}>
                      {c.status === "issued" ? t("revoke") : t("reinstate")}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
