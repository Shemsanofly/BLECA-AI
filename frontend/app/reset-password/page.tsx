"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { sb } from "@/lib/supabase";
import { useT } from "@/lib/i18n";
import { AuthShell } from "@/components/auth-shell";
import { PasswordInput } from "@/components/password-input";
import { Alert, Button, ButtonLink, ErrorText, Field, Spinner } from "@/components/ui";

type State = "checking" | "ready" | "invalid" | "done";

export default function ResetPassword() {
  const router = useRouter();
  const { t } = useT();
  const [state, setState] = useState<State>("checking");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const started = useRef(false);

  useEffect(() => {
    // Recovery tokens are single-use, so never verify twice (React dev mode runs effects twice).
    if (started.current) return;
    started.current = true;
    (async () => {
      const client = sb();
      const query = new URLSearchParams(window.location.search);
      const hash = new URLSearchParams(window.location.hash.slice(1));
      const tokenHash = query.get("token_hash");
      let ok = false;
      if (query.get("error_description") || hash.get("error_description")) {
        ok = false;
      } else if (tokenHash && query.get("type") === "recovery") {
        // Email template link (works when the email is opened on a different device).
        const { error } = await client.auth.verifyOtp({ type: "recovery", token_hash: tokenHash });
        ok = !error;
      } else {
        // Default link: the Supabase client exchanges ?code= (same browser) during start-up.
        const { data } = await client.auth.getSession();
        ok = !!data.session;
      }
      // Keep one-time tokens out of the address bar and browser history.
      window.history.replaceState(null, "", "/reset-password");
      setState(ok ? "ready" : "invalid");
    })();
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (password !== confirm) return setErr(t("passwordsDontMatch"));
    setBusy(true); setErr("");
    const { error } = await sb().auth.updateUser({ password });
    setBusy(false);
    if (error) return setErr(error.message);
    setState("done");
    setTimeout(() => router.replace("/dashboard"), 1500);
  }

  return (
    <AuthShell title={t("newPasswordTitle")}>
      {state === "checking" && (
        <div className="flex items-center justify-center gap-2 py-4 text-sm text-slate-600" role="status">
          <Spinner className="h-5 w-5 text-brand-600" />{t("verifyingLink")}
        </div>
      )}
      {state === "invalid" && (
        <div className="space-y-4">
          <Alert tone="error">{t("resetLinkInvalid")}</Alert>
          <ButtonLink href="/forgot-password" className="w-full">{t("requestNewLink")}</ButtonLink>
        </div>
      )}
      {state === "done" && <Alert tone="success">{t("passwordUpdated")}</Alert>}
      {state === "ready" && (
        <form onSubmit={submit} className="space-y-4">
          <Field label={t("newPassword")} hint={t("passwordHint")}>
            <PasswordInput showStrength autoComplete="new-password" minLength={8} required autoFocus value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          <Field label={t("confirmPassword")}>
            <PasswordInput autoComplete="new-password" minLength={8} required value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          </Field>
          <ErrorText msg={err} />
          <Button size="lg" className="w-full" loading={busy}>{t("savePassword")}</Button>
        </form>
      )}
    </AuthShell>
  );
}
