"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, downloadFile, put } from "@/lib/api";
import { useMe } from "@/lib/me";
import { sb } from "@/lib/supabase";
import { useT } from "@/lib/i18n";
import type { NotificationList } from "@/lib/types";
import { LanguageToggle } from "@/components/language-toggle";
import { Alert, Button, Card, ErrorText, Field, Input, PageHeader } from "@/components/ui";

export default function AccountPage() {
  const me = useMe();
  const { t } = useT();
  const router = useRouter();
  const [prefs, setPrefs] = useState<NotificationList | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [confirm, setConfirm] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => { api<NotificationList>("/notifications").then(setPrefs).catch(() => {}); }, []);

  async function download() {
    setDownloading(true); setErr("");
    try { await downloadFile("/me/export", "bleca-my-data.json"); } catch (e: any) { setErr(e.message); }
    setDownloading(false);
  }
  async function setEmail(enabled: boolean) {
    if (!prefs) return;
    setPrefs({ ...prefs, email_notifications: enabled });
    await put("/notifications/preferences", { email_notifications: enabled }).catch((e) => setErr(e.message));
  }
  async function remove(e: React.FormEvent) {
    e.preventDefault();
    setDeleting(true); setErr("");
    try {
      await api("/me", { method: "DELETE", body: JSON.stringify({ confirm }) });
      await sb().auth.signOut().catch(() => {});
      router.replace("/?deleted=1");
      router.refresh();
    } catch (e: any) { setErr(e.message); setDeleting(false); }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <PageHeader title={t("account")} subtitle={t("accountIntro")} />
      <ErrorText msg={err} />
      <Card className="space-y-2">
        <p className="font-semibold">{me.full_name}</p>
        <p className="text-sm text-slate-600">{me.email}</p>
        <div className="flex flex-wrap items-center gap-3 pt-2">
          <span className="text-sm text-slate-700">{t("language")}:</span>
          <LanguageToggle />
        </div>
      </Card>

      <Card className="space-y-2">
        <h2 className="font-semibold">{t("notificationSettings")}</h2>
        {prefs?.email_enabled ? (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="h-4 w-4" checked={prefs.email_notifications} onChange={(e) => setEmail(e.target.checked)} />
            {t("emailMe")}
          </label>
        ) : <p className="text-sm text-slate-600">{t("emailUnavailable")}</p>}
      </Card>

      <Card className="space-y-3">
        <h2 className="font-semibold">{t("yourData")}</h2>
        <p className="text-sm text-slate-600">{t("downloadDataBody")}</p>
        <Button variant="outline" onClick={download} loading={downloading}>{t("downloadData")}</Button>
        <p className="text-sm"><Link href="/privacy" className="font-medium text-brand-700 underline">{t("privacyNotice")}</Link></p>
      </Card>

      <Card className="space-y-3 border-red-200">
        <h2 className="font-semibold text-red-800">{t("deleteAccount")}</h2>
        <Alert tone="warning">{t("deleteAccountBody")}</Alert>
        <form onSubmit={remove} className="space-y-3">
          <Field label={t("deleteConfirmLabel")}>
            <Input autoComplete="off" spellCheck={false} value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          </Field>
          <Button variant="danger" loading={deleting} disabled={confirm !== "DELETE"}>{t("deleteForever")}</Button>
        </form>
      </Card>
    </div>
  );
}
