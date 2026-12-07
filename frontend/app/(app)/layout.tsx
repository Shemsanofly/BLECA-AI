"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { sb } from "@/lib/supabase";
import { api } from "@/lib/api";
import { MeContext } from "@/lib/me";
import { hasSavedLang, useT } from "@/lib/i18n";
import { PageTitle } from "@/lib/use-title";
import type { Me } from "@/lib/types";
import {
  AwardIcon, BookIcon, ChatIcon, ClipboardIcon, HomeIcon, LayersIcon, LogOutIcon, Logo, MapIcon, SettingsIcon,
  ShieldIcon, UserIcon, UsersIcon, WifiOffIcon, XIcon,
} from "@/components/icons";
import { LanguageToggle } from "@/components/language-toggle";
import { ThemeToggle } from "@/components/theme-toggle";
import { NotificationBell } from "@/components/notification-bell";
import { Avatar, Button, PageSkeleton, Skeleton } from "@/components/ui";

type NavItem = { href: string; label: string; icon: (p: { size?: number; className?: string }) => React.ReactElement; exact?: boolean };
type NavGroup = { label: string; items: NavItem[] };

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const { t, setLang } = useT();
  const [me, setMe] = useState<Me | null>(null);
  const [err, setErr] = useState("");
  const [retrying, setRetrying] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  // A sleeping server can take most of a minute to answer the first request; say so.
  const [slow, setSlow] = useState(false);
  const section = ([
    ["/dashboard", t("home")], ["/courses", t("courses")], ["/roadmap", t("roadmap")], ["/tutor", t("tutor")],
    ["/onboarding", t("stepProfile")], ["/assessment", t("stepAssessment")], ["/mentor", t("myMentees")],
    ["/certificates", t("certificates")], ["/results", t("myResults")], ["/account", t("account")], ["/admin/courses", t("courseManagement")], ["/admin/reviews", t("reviews")],
    ["/admin/tutor-answers", t("tutorAnswers")], ["/admin/mentoring", t("mentoring")], ["/admin/certificates", t("certificates")], ["/admin", t("admin")],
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
  useEffect(() => { setMenuOpen(false); }, [path]);
  useEffect(() => {
    if (me || err) return setSlow(false);
    const timer = setTimeout(() => setSlow(true), 5000);
    return () => clearTimeout(timer);
  }, [me, err]);

  if (err) return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 p-6 text-center">
      {pageTitle}
      <Logo className="mb-4" />
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-slate-600 shadow-lift ring-1 ring-slate-200"><WifiOffIcon size={26} /></span>
      <p className="font-display text-xl font-medium text-slate-900">{err}</p>
      <p className="text-sm text-slate-600">{t("serverWaking")}</p>
      <Button onClick={load} loading={retrying}>{t("retry")}</Button>
    </main>
  );
  if (!me) return (
    <div className="min-h-screen lg:pl-64">
      {pageTitle}
      <div className="fixed inset-y-0 left-0 hidden w-64 border-r border-slate-200 bg-white p-5 lg:block">
        <Logo />
        <div className="mt-8 space-y-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-9" />)}</div>
      </div>
      <div className="flex h-16 items-center justify-between border-b border-slate-200/80 px-4 lg:hidden"><Logo /><Skeleton className="h-8 w-8 rounded-full" /></div>
      <div className="mx-auto max-w-[1100px] px-4 py-8 sm:px-6 lg:px-10">
        {slow && <p role="status" className="mb-6 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 shadow-card">{t("serverStarting")}</p>}
        <PageSkeleton />
      </div>
    </div>
  );

  const isAdmin = me.roles.includes("admin");
  const isStaff = isAdmin || me.roles.includes("instructor");
  const isMentor = me.roles.includes("mentor");
  const isLearner = me.roles.includes("learner");

  const groups: NavGroup[] = [
    { label: t("navLearn"), items: [
      { href: "/dashboard", label: t("home"), icon: HomeIcon },
      ...(isLearner ? [
        { href: "/courses", label: t("courses"), icon: BookIcon },
        { href: "/roadmap", label: t("roadmap"), icon: MapIcon },
        { href: "/tutor", label: t("tutor"), icon: ChatIcon },
      ] : []),
    ] },
    ...(isLearner ? [{ label: t("navProgress"), items: [{ href: "/results", label: t("myResults"), icon: ClipboardIcon }] }] : []),
    ...(isMentor ? [{ label: t("navMentor"), items: [{ href: "/mentor", label: t("mentees"), icon: UsersIcon }] }] : []),
    ...(isStaff ? [{ label: t("navManage"), items: [
      { href: "/admin", label: t("overview"), icon: ShieldIcon, exact: true },
      { href: "/admin/courses", label: t("courseManagement"), icon: LayersIcon },
      { href: "/admin/reviews", label: t("reviews"), icon: ClipboardIcon },
      { href: "/admin/tutor-answers", label: t("tutorAnswers"), icon: ChatIcon },
      ...(isAdmin ? [
        { href: "/admin/mentoring", label: t("mentoring"), icon: UsersIcon },
        { href: "/admin/certificates", label: t("certificates"), icon: AwardIcon },
      ] : []),
    ] }] : []),
  ];
  const tabs: NavItem[] = [
    { href: "/dashboard", label: t("home"), icon: HomeIcon },
    ...(isLearner ? [
      { href: "/courses", label: t("courses"), icon: BookIcon },
      { href: "/roadmap", label: t("roadmap"), icon: MapIcon },
      { href: "/tutor", label: t("tutor"), icon: ChatIcon },
    ] : []),
    ...(isMentor ? [{ href: "/mentor", label: t("mentees"), icon: UsersIcon }] : []),
    ...(isStaff ? [{ href: "/admin", label: t("admin"), icon: ShieldIcon }] : []),
  ];
  const isActive = (item: Pick<NavItem, "href" | "exact">) => path === item.href || (!item.exact && path.startsWith(`${item.href}/`));
  const name = me.full_name || me.email || "";

  async function signOut() { await sb().auth.signOut(); router.replace("/login"); router.refresh(); }

  const sideLink = (item: NavItem, onClick?: () => void) => {
    const active = isActive(item);
    return (
      <Link key={item.href} href={item.href} onClick={onClick} aria-current={active ? "page" : undefined}
        className={`group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${active ? "bg-brand-50 text-brand-800" : "text-slate-600 hover:bg-slate-900/[0.04] hover:text-slate-900"}`}>
        {active && <span className="absolute -left-3 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-brand-700" aria-hidden="true" />}
        <item.icon size={18} className={active ? "text-brand-700" : "text-slate-500 group-hover:text-slate-700"} />
        {item.label}
      </Link>
    );
  };

  const navGroups = (onClick?: () => void) => groups.map((g) => (
    <div key={g.label}>
      <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">{g.label}</p>
      <div className="space-y-0.5">{g.items.map((item) => sideLink(item, onClick))}</div>
    </div>
  ));

  return (
    <MeContext.Provider value={me}>
      {pageTitle}
      <div className="min-h-screen lg:pl-64">
        {/* Sidebar (wide screens) */}
        <aside className="fixed bottom-0 left-0 top-[var(--demo-banner,0px)] z-30 hidden w-64 flex-col border-r border-slate-200 bg-white print:hidden lg:flex">
          <div className="flex h-16 items-center px-5"><Link href="/dashboard" aria-label="BLECA AI" className="rounded-lg"><Logo /></Link></div>
          <nav aria-label={t("menu")} className="flex-1 space-y-6 overflow-y-auto px-4 py-4">{navGroups()}</nav>
          <div className="border-t border-slate-200 p-3">
            <Link href="/account" aria-current={isActive({ href: "/account" }) ? "page" : undefined}
              className={`flex items-center gap-3 rounded-lg p-2 transition-colors ${isActive({ href: "/account" }) ? "bg-brand-50" : "hover:bg-slate-900/[0.04]"}`}>
              <Avatar name={name} size={34} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-slate-900">{me.full_name || t("account")}</span>
                <span className="block truncate text-xs text-slate-500">{me.email}</span>
              </span>
              <SettingsIcon size={16} className="shrink-0 text-slate-500" />
              <span className="sr-only">{t("account")}</span>
            </Link>
            <div className="mt-2 flex items-center justify-between gap-1">
              <span className="flex items-center"><LanguageToggle /><ThemeToggle /></span>
              <Button variant="ghost" size="sm" onClick={signOut}><LogOutIcon size={16} />{t("signOut")}</Button>
            </div>
          </div>
        </aside>

        {/* Top bar */}
        <header className="sticky top-[var(--demo-banner,0px)] z-20 border-b border-slate-200/80 bg-paper/85 backdrop-blur-md print:hidden">
          <div className="mx-auto flex h-14 max-w-[1100px] items-center justify-between gap-3 px-4 sm:h-16 sm:px-6 lg:px-10">
            <Link href="/dashboard" aria-label="BLECA AI" className="rounded-lg lg:hidden"><Logo compact /></Link>
            <p className="hidden text-sm font-medium text-slate-500 lg:block">{section ? section[1] : ""}</p>
            <div className="flex items-center gap-1">
              <NotificationBell />
              <button type="button" onClick={() => setMenuOpen(true)} aria-haspopup="dialog" aria-expanded={menuOpen}
                className="ml-1 rounded-full p-0.5 transition-shadow hover:ring-2 hover:ring-slate-200 lg:hidden">
                <Avatar name={name} size={32} /><span className="sr-only">{t("accountMenu")}</span>
              </button>
            </div>
          </div>
        </header>

        <main id="main" className="mx-auto w-full max-w-[1100px] space-y-6 px-4 pb-28 pt-6 sm:px-6 sm:pt-8 lg:px-10 lg:pb-16 print:p-0">{children}</main>

        {/* Bottom tabs (phones and tablets) */}
        <nav aria-label={t("menu")} className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur-md print:hidden lg:hidden">
          <div className="mx-auto flex max-w-xl">
            {tabs.map((n) => {
              const active = isActive(n);
              return (
                <Link key={n.href} href={n.href} aria-current={active ? "page" : undefined}
                  className={`flex min-h-[56px] flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${active ? "text-brand-800" : "text-slate-500 hover:text-slate-800"}`}>
                  <span className={`flex h-7 w-14 items-center justify-center rounded-full transition-colors duration-200 ${active ? "bg-brand-100" : ""}`}><n.icon size={20} /></span>
                  <span className="max-w-full truncate px-1">{n.label}</span>
                </Link>
              );
            })}
          </div>
        </nav>

        {menuOpen && <MobileMenu onClose={() => setMenuOpen(false)} name={name} me={me} signOut={signOut}>{navGroups(() => setMenuOpen(false))}</MobileMenu>}
      </div>
    </MeContext.Provider>
  );
}

function MobileMenu({ onClose, name, me, signOut, children }: { onClose: () => void; name: string; me: Me; signOut: () => void; children: React.ReactNode }) {
  const { t } = useT();
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Modal sheet: move focus in, keep Tab inside, close on Escape, return focus afterwards.
    const opener = document.activeElement as HTMLElement | null;
    const el = panel.current;
    el?.querySelector<HTMLElement>("button, a[href]")?.focus();
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { onClose(); return; }
      if (e.key !== "Tab" || !el) return;
      const items = Array.from(el.querySelectorAll<HTMLElement>("button, a[href]"));
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = ""; opener?.focus?.(); };
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label={t("accountMenu")}>
      <div className="absolute inset-0 animate-fade-in bg-night/50 backdrop-blur-[2px]" onClick={onClose} />
      <div ref={panel} className="absolute inset-y-0 right-0 flex w-[86%] max-w-sm animate-slide-in-right flex-col bg-white shadow-pop">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <Avatar name={name} size={40} />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-slate-900">{me.full_name || t("account")}</p>
              <p className="truncate text-xs text-slate-500">{me.email}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label={t("closePanel")} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><XIcon size={20} /></button>
        </div>
        <nav aria-label={t("menu")} className="flex-1 space-y-6 overflow-y-auto px-4 py-5">
          {children}
          <div className="space-y-0.5 border-t border-slate-200 pt-4">
            <Link href="/account" onClick={onClose} className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100">
              <UserIcon size={18} className="text-slate-500" />{t("account")}
            </Link>
          </div>
        </nav>
        <div className="pb-safe flex items-center justify-between gap-2 border-t border-slate-200 p-3">
          <span className="flex items-center"><LanguageToggle /><ThemeToggle /></span>
          <Button variant="ghost" size="sm" onClick={signOut}><LogOutIcon size={16} />{t("signOut")}</Button>
        </div>
      </div>
    </div>
  );
}
