"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { sb } from "@/lib/supabase";
import { useT } from "@/lib/i18n";
import { Button, Card, ErrorText, Input, Label } from "@/components/ui";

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
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-4 p-4">
      <h1 className="text-2xl font-bold text-brand-700">BLECA AI</h1>
      <Card>
        <form onSubmit={submit} className="space-y-4">
          <div><Label>{t("fullName")}</Label><Input required value={name} onChange={(e) => setName(e.target.value)} /></div>
          <div><Label>{t("email")}</Label><Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
          <div><Label>{t("password")}</Label><Input type="password" minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} /></div>
          <ErrorText msg={err} />
          {info && <p className="rounded-lg bg-brand-50 p-3 text-sm text-brand-700">{info}</p>}
          <Button className="w-full" disabled={busy}>{t("signup")}</Button>
        </form>
      </Card>
      <p className="text-center text-sm"><Link className="font-medium text-brand-700" href="/login">{t("login")}</Link></p>
    </main>
  );
}
