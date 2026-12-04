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
import { ThemePicker } from "@/components/theme-toggle";
import { Avatar, Button, ErrorText, Field, Input, PageHeader } from "@/components/ui";
import { DownloadIcon, TrashIcon } from "@/components/icons";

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

  const row = "grid gap-4 border-t border-slate-200 py-6 first:border-t-0 md:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] md:gap-8";
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader title={t("account")} subtitle={t("accountIntro")} />
      <ErrorText msg={err} />
      <div className="rounded-xl border border-slate-200 bg-white px-5 shadow-card sm:px-6">
        <section className={row} aria-labelledby="acc-profile">
          <div>
            <h2 id="acc-profile" className="font-semibold text-slate-900">{t("profileHeading")}</h2>
            <p className="mt-1 text-sm text-slate-500">{t("signedInAs")}</p>
          </div>
          <div className="flex items-center gap-4">
            <Avatar name={me.full_name || me.email} size={52} />
            <div className="min-w-0">
              <p className="truncate font-semibold text-slate-900">{me.full_name}</p>
              <p className="truncate text-sm text-slate-600">{me.email}</p>
            </div>
          </div>
        </section>

        <section className={row} aria-labelledby="acc-lang">
          <div><h2 id="acc-lang" className="font-semibold text-slate-900">{t("language")}</h2></div>
          <div><LanguageToggle className="border border-slate-200 bg-white shadow-card" /></div>
        </section>

        <section className={row} aria-labelledby="acc-theme">
          <div><h2 id="acc-theme" className="font-semibold text-slate-900">{t("appearance")}</h2></div>
          <div><ThemePicker /></div>
        </section>

        <section className={row} aria-labelledby="acc-notif">
          <div><h2 id="acc-notif" className="font-semibold text-slate-900">{t("notificationSettings")}</h2></div>
          <div>
            {prefs?.email_enabled ? (
              <label className="flex w-fit cursor-pointer items-center gap-3 text-sm font-medium text-slate-800">
                <input type="checkbox" role="switch" className="peer sr-only" checked={prefs.email_notifications} onChange={(e) => setEmail(e.target.checked)} />
                <span aria-hidden="true" className="relative h-6 w-11 shrink-0 rounded-full bg-slate-300 transition-colors after:absolute after:left-0.5 after:top-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow-card after:transition-transform peer-checked:bg-brand-700 peer-checked:after:translate-x-5 peer-focus-visible:ring-2 peer-focus-visible:ring-brand-600 peer-focus-visible:ring-offset-2" />
                {t("emailMe")}
              </label>
            ) : <p className="text-sm text-slate-600">{t("emailUnavailable")}</p>}
          </div>
        </section>

        <section className={row} aria-labelledby="acc-data">
          <div>
            <h2 id="acc-data" className="font-semibold text-slate-900">{t("yourData")}</h2>
            <p className="mt-1 text-sm leading-relaxed text-slate-500">{t("downloadDataBody")}</p>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <Button variant="outline" onClick={download} loading={downloading}><DownloadIcon size={16} />{t("downloadData")}</Button>
            <Link href="/privacy" className="text-sm font-medium text-brand-700 underline decoration-brand-300 underline-offset-2 hover:decoration-brand-700">{t("privacyNotice")}</Link>
          </div>
        </section>
      </div>

      <section aria-labelledby="acc-delete" className="rounded-xl border border-red-200 bg-white p-5 shadow-card sm:p-6">
        <div className="grid gap-4 md:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] md:gap-8">
          <div>
            <h2 id="acc-delete" className="font-semibold text-red-700">{t("deleteAccount")}</h2>
          </div>
          <div className="space-y-4">
            <p className="text-sm leading-relaxed text-slate-700">{t("deleteAccountBody")}</p>
            <form onSubmit={remove} className="space-y-3">
              <Field label={t("deleteConfirmLabel")}>
                <Input autoComplete="off" spellCheck={false} value={confirm} onChange={(e) => setConfirm(e.target.value)} className="font-mono sm:max-w-xs" />
              </Field>
              <Button variant={confirm === "DELETE" ? "destructive" : "danger"} loading={deleting} disabled={confirm !== "DELETE"}><TrashIcon size={16} />{t("deleteForever")}</Button>
            </form>
          </div>
        </div>
      </section>
    </div>
  );
}
