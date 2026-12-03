"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { sb } from "@/lib/supabase";
import { api } from "@/lib/api";
import { MeContext } from "@/lib/me";
import { hasSavedLang, useT } from "@/lib/i18n";
import { PageTitle } from "@/lib/use-title";
import type { Me } from "@/lib/types";
import { BookIcon, ChatIcon, HomeIcon, LogOutIcon, Logo, MapIcon, ShieldIcon, UserIcon } from "@/components/icons";
import { LanguageToggle } from "@/components/language-toggle";
import { NotificationBell } from "@/components/notification-bell";
import { Button, PageSkeleton, Skeleton } from "@/components/ui";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const { t, setLang } = useT();
  const [me, setMe] = useState<Me | null>(null);
  const [err, setErr] = useState("");
  const [retrying, setRetrying] = useState(false);
  const section = ([
    ["/dashboard", t("home")], ["/courses", t("courses")], ["/roadmap", t("roadmap")], ["/tutor", t("tutor")],
    ["/onboarding", t("stepProfile")], ["/assessment", t("stepAssessment")], ["/mentor", t("myMentees")],
    ["/certificates", t("certificates")], ["/results", t("myResults")], ["/account", t("account")], ["/admin/courses", t("courseManagement")], ["/admin/reviews", t("reviews")],
    ["/admin/mentoring", t("mentoring")], ["/admin/certificates", t("certificates")], ["/admin", t("admin")],
  ] as const).find(([href]) => path === href || path.startsWith(`${href}/`));
  const pageTitle = <PageTitle title={section ? section[1] : null} />;

  const load = useCallback(async () => {
    setErr(""); setRetrying(true);
    const { data } = await sb().auth.getSession();
    if (!data.session) return router.replace(`/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
    try {
      const m = await api<Me>("/me");
      setMe(m);
      // Respect the learner's saved preference until they pick a language on this device.
      if (!hasSavedLang() && (m.preferred_language === "en" || m.preferred_language === "sw")) setLang(m.preferred_language);
    } catch (e: any) { setErr(e.message || t("serverUnreachable")); }
    finally { setRetrying(false); }
  }, [router, setLang, t]);
  // Load once on mount; load() itself changes when the language does.
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (err) return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-3 p-6 text-center">
      {pageTitle}
      <Logo className="mb-2" />
      <p className="text-sm font-medium text-slate-800">{err}</p>
      <p className="text-sm text-slate-500">{t("serverWaking")}</p>
      <Button onClick={load} loading={retrying}>{t("retry")}</Button>
    </main>
  );
  if (!me) return (
    <div className="mx-auto max-w-5xl px-4 py-4">
      {pageTitle}
      <div className="mb-6 flex items-center justify-between"><Logo /><Skeleton className="h-8 w-24" /></div>
      <PageSkeleton />
    </div>
  );

  const isStaff = me.roles.includes("admin") || me.roles.includes("instructor");
  const isMentor = me.roles.includes("mentor");
  const isLearner = me.roles.includes("learner");
  const nav = [
    { href: "/dashboard", label: t("home"), icon: HomeIcon },
    ...(isLearner ? [
      { href: "/courses", label: t("courses"), icon: BookIcon },
      { href: "/roadmap", label: t("roadmap"), icon: MapIcon },
      { href: "/tutor", label: t("tutor"), icon: ChatIcon },
    ] : []),
    ...(isMentor ? [{ href: "/mentor", label: t("mentees"), icon: UserIcon }] : []),
    ...(isStaff ? [{ href: "/admin", label: t("admin"), icon: ShieldIcon }] : []),
  ];
  const isActive = (href: string) => path === href || path.startsWith(`${href}/`);

  async function signOut() { await sb().auth.signOut(); router.replace("/login"); router.refresh(); }

  return (
    <MeContext.Provider value={me}>
      {pageTitle}
      <div className="flex min-h-screen flex-col">
        <header className="sticky top-0 z-30 print:hidden border-b border-slate-200/70 bg-white/85 backdrop-blur">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-4 py-2.5 sm:gap-4">
            <Link href="/dashboard" aria-label="BLECA AI"><Logo compact /></Link>
            <nav aria-label={t("menu")} className="hidden items-center gap-1 md:flex">
              {nav.map((n) => (
                <Link key={n.href} href={n.href} aria-current={isActive(n.href) ? "page" : undefined}
                  className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${isActive(n.href) ? "bg-brand-50 text-brand-700" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"}`}>
                  <n.icon size={18} />{n.label}
                </Link>
              ))}
            </nav>
            <div className="flex items-center gap-1 sm:gap-2">
              <NotificationBell />
              <Link href="/account" aria-label={t("account")} title={t("account")} aria-current={isActive("/account") ? "page" : undefined}
                className={`flex h-9 w-9 items-center justify-center rounded-lg hover:bg-slate-100 ${isActive("/account") ? "bg-brand-50 text-brand-700" : "text-slate-700"}`}>
                <UserIcon size={20} />
              </Link>
              <LanguageToggle />
              <Button variant="ghost" size="sm" onClick={signOut} aria-label={t("signOut")} title={t("signOut")}>
                <LogOutIcon size={18} /><span className="hidden sm:inline">{t("signOut")}</span>
              </Button>
            </div>
          </div>
        </header>
        <main id="main" className="mx-auto w-full max-w-5xl flex-1 space-y-5 px-4 pb-28 pt-5 md:pb-12 print:p-0">{children}</main>
        <nav aria-label={t("menu")} className="pb-safe print:hidden fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur md:hidden">
          <div className="mx-auto flex max-w-3xl">
            {nav.map((n) => {
              const active = isActive(n.href);
              return (
                <Link key={n.href} href={n.href} aria-current={active ? "page" : undefined}
                  className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${active ? "text-brand-700" : "text-slate-500"}`}>
                  <span className={`flex h-7 w-12 items-center justify-center rounded-full transition-colors ${active ? "bg-brand-100" : ""}`}><n.icon size={20} /></span>
                  <span className="max-w-full truncate px-1">{n.label}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      </div>
    </MeContext.Provider>
  );
}
