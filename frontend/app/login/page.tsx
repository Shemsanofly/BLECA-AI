"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { sb } from "@/lib/supabase";
import { useT } from "@/lib/i18n";
import { Button, Card, ErrorText, Input, Label } from "@/components/ui";

export default function Login() {
  const router = useRouter();
  const { t } = useT();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr("");
    const { error } = await sb().auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) setErr(error.message); else router.push("/dashboard");
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-4 p-4">
      <h1 className="text-2xl font-bold text-brand-700">BLECA AI</h1>
      <Card>
        <form onSubmit={submit} className="space-y-4">
          <div><Label>{t("email")}</Label><Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
          <div><Label>{t("password")}</Label><Input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} /></div>
          <ErrorText msg={err} />
          <Button className="w-full" disabled={busy}>{t("login")}</Button>
        </form>
      </Card>
      <p className="text-center text-sm">{t("noAccount")} <Link className="font-medium text-brand-700" href="/signup">{t("signup")}</Link></p>
    </main>
  );
}
