"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { sb } from "@/lib/supabase";
import { useT } from "@/lib/i18n";
import { AuthShell } from "@/components/auth-shell";
import { PasswordInput } from "@/components/password-input";
import { Alert, Button, ErrorText, Field, Input } from "@/components/ui";

export default function Signup() {
  const router = useRouter();
  const { t } = useT();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr(""); setInfo("");
    const { data, error } = await sb().auth.signUp({ email, password, options: { data: { full_name: name } } });
    setBusy(false);
    if (error) return setErr(error.message);
    if (data.session) router.push("/onboarding");
    else setInfo(t("confirmEmail"));
  }

  return (
    <AuthShell variant="signup" title={t("signupTitle")} subtitle={t("signupSubtitle")}
      footer={<>{t("haveAccount")} <Link className="font-semibold text-brand-700 hover:underline" href="/login">{t("login")}</Link></>}>
      {info ? <Alert tone="success">{info}</Alert> : (
        <form onSubmit={submit} className="space-y-4">
          <Field label={t("fullName")}><Input autoComplete="name" required value={name} onChange={(e) => setName(e.target.value)} /></Field>
          <Field label={t("email")}><Input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
          <Field label={t("password")} hint={t("passwordHint")}>
            <PasswordInput showStrength autoComplete="new-password" minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          <p className="text-xs text-slate-600">{t("privacyAgreement")} <Link href="/privacy" className="font-medium text-brand-700 underline">{t("readPrivacy")}</Link>.</p>
          <ErrorText msg={err} />
          <Button size="lg" className="w-full" loading={busy}>{t("signup")}</Button>
        </form>
      )}
    </AuthShell>
  );
}
