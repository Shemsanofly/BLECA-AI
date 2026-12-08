"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { safeNext } from "@/lib/redirect";
import { sb } from "@/lib/supabase";
import { useT } from "@/lib/i18n";
import { AuthShell } from "@/components/auth-shell";
import { PasswordInput } from "@/components/password-input";
import { Button, ErrorText, Field, Input } from "@/components/ui";
import { ChatIcon, ShieldIcon, UserIcon } from "@/components/icons";
import { DEMO, DEMO_ACCOUNTS, DEMO_PASSWORD } from "@/lib/demo";

export default function Login() {
  const router = useRouter();
  const { t } = useT();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    await signIn(email, password);
  }

  async function signIn(email: string, password: string) {
    setBusy(true); setErr("");
    const { error } = await sb().auth.signInWithPassword({ email, password });
    if (error) { setErr(error.message); setBusy(false); return; }
    // Return to the page the visitor was sent here from, if any.
    router.replace(safeNext(new URLSearchParams(window.location.search).get("next")));
    router.refresh();
  }

  return (
    <AuthShell title={t("loginTitle")} subtitle={t("loginSubtitle")}
      footer={<>{t("noAccount")} <Link className="font-semibold text-brand-700 hover:underline" href="/signup">{t("signup")}</Link></>}>
      <form onSubmit={submit} className="space-y-4">
        <Field label={t("email")}><Input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
        <div>
          <Field label={t("password")}><PasswordInput autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
          <div className="mt-1.5 text-right">
            <Link href="/forgot-password" className="text-sm font-medium text-brand-700 hover:underline">{t("forgotPassword")}</Link>
          </div>
        </div>
        <ErrorText msg={err} />
        <Button size="lg" className="w-full" loading={busy}>{t("login")}</Button>
      </form>
      {DEMO && (
        <div className="mt-6 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4">
          <p className="text-sm font-semibold text-slate-800">{t("demoAccounts")}</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-3">
            {DEMO_ACCOUNTS.map((a) => {
              const Icon = a.role === "learner" ? UserIcon : a.role === "mentor" ? ChatIcon : ShieldIcon;
              return (
                <Button key={a.email} type="button" variant="outline" className="px-2 sm:flex-col sm:gap-1.5 sm:py-3" disabled={busy} onClick={() => signIn(a.email, DEMO_PASSWORD)}>
                  <Icon size={18} className="text-brand-700" />
                  {t(a.role === "learner" ? "roleLearner" : a.role === "mentor" ? "roleMentor" : "roleAdmin")}
                </Button>
              );
            })}
          </div>
        </div>
      )}
    </AuthShell>
  );
}
