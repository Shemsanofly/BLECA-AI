"use client";
import { useState } from "react";
import Link from "next/link";
import { sb } from "@/lib/supabase";
import { useT } from "@/lib/i18n";
import { AuthShell } from "@/components/auth-shell";
import { Alert, Button, ErrorText, Field, Input } from "@/components/ui";

export default function ForgotPassword() {
  const { t } = useT();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr("");
    const { error } = await sb().auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setBusy(false);
    // Show the same confirmation whether or not the address has an account.
    if (error) setErr(error.message); else setSent(true);
  }

  return (
    <AuthShell title={t("resetTitle")} subtitle={t("resetIntro")}
      footer={<Link className="font-semibold text-brand-700 hover:underline" href="/login">{t("backToLogin")}</Link>}>
      {sent ? <Alert tone="success">{t("resetSent")}</Alert> : (
        <form onSubmit={submit} className="space-y-4">
          <Field label={t("email")}><Input type="email" autoComplete="email" required autoFocus value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
          <ErrorText msg={err} />
          <Button size="lg" className="w-full" loading={busy}>{t("sendResetLink")}</Button>
        </form>
      )}
    </AuthShell>
  );
}
