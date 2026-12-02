"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { sb } from "@/lib/supabase";
import { api } from "@/lib/api";
import { MeContext } from "@/lib/me";
import { useT } from "@/lib/i18n";
import type { Me } from "@/lib/types";
import { Button } from "@/components/ui";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const { t, lang, setLang } = useT();
  const [me, setMe] = useState<Me | null>(null);
  const [err, setErr] = useState("");

  async function load() {
    setErr("");
    const { data } = await sb().auth.getSession();
    if (!data.session) return router.replace("/login");
    try { setMe(await api<Me>("/me")); }
    catch (e: any) { setErr(e.message || "Could not reach the server."); }
  }
  useEffect(() => { load(); /* eslint-disable-next-line */ }, []);

  if (err) return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-3 p-6 text-center">
      <p className="text-sm text-slate-600">{err}</p>
      <p className="text-xs text-slate-500">The server may be waking up. Try again in a few seconds.</p>
      <Button onClick={load}>Retry</Button>
    </main>
  );
  if (!me) return <main className="p-6 text-center text-sm text-slate-500">{t("loading")}</main>;

  const isStaff = me.roles.includes("admin") || me.roles.includes("instructor");
  const nav = [
    { href: "/dashboard", label: t("home") },
    { href: "/courses", label: t("courses") },
    { href: "/roadmap", label: t("roadmap") },
    { href: "/tutor", label: t("tutor") },
    ...(isStaff ? [{ href: "/admin", label: t("admin") }] : []),
  ];

  return (
    <MeContext.Provider value={me}>
      <div className="mx-auto flex min-h-screen max-w-3xl flex-col">
        <header className="flex items-center justify-between px-4 py-3">
          <span className="font-bold text-brand-700">BLECA AI</span>
          <div className="flex items-center gap-2">
            <button className="rounded-lg border px-2 py-1 text-xs" onClick={() => setLang(lang === "en" ? "sw" : "en")}>
              {lang === "en" ? "Kiswahili" : "English"}
            </button>
            <Button variant="ghost" className="!min-h-0 !py-1 text-xs" onClick={async () => { await sb().auth.signOut(); router.replace("/login"); }}>
              {t("signOut")}
            </Button>
          </div>
        </header>
        <main className="flex-1 space-y-4 px-4 pb-24">{children}</main>
        <nav className="fixed inset-x-0 bottom-0 border-t bg-white">
          <div className="mx-auto flex max-w-3xl justify-around">
            {nav.map((n) => (
              <Link key={n.href} href={n.href}
                className={`flex-1 py-3 text-center text-xs font-medium ${path.startsWith(n.href) ? "text-brand-700" : "text-slate-500"}`}>
                {n.label}
              </Link>
            ))}
          </div>
        </nav>
      </div>
    </MeContext.Provider>
  );
}
