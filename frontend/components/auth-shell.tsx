"use client";
import Link from "next/link";
import { useT } from "@/lib/i18n";
import { PageTitle } from "@/lib/use-title";
import { ArrowLeftIcon, AwardIcon, BookIcon, CheckIcon, Logo, MapIcon, SparklesIcon } from "./icons";
import { LanguageToggle } from "./language-toggle";
import { ThemeToggle } from "./theme-toggle";

/** Sign-in, sign-up, password and verification screens: the form on the left, a quiet brand panel on wide screens. */
export function AuthShell({ title, subtitle, children, footer, aside = true }: { title: string; subtitle?: string; children: React.ReactNode; footer?: React.ReactNode; aside?: boolean }) {
  const { t } = useT();
  return (
    <div className={`grid min-h-screen bg-white ${aside ? "lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)]" : ""}`}>
      <PageTitle title={title} />
      <div className="flex min-h-screen flex-col">
        <header className="flex items-center justify-between px-5 py-5 sm:px-8">
          <Link href="/" aria-label="BLECA AI" className="rounded-lg"><Logo /></Link>
          <span className="flex items-center"><LanguageToggle /><ThemeToggle /></span>
        </header>
        <main id="main" className="mx-auto flex w-full max-w-[400px] flex-1 flex-col justify-center px-5 pb-16 pt-4">
          {/* Shown at once, without an entrance animation, so the title appears as soon as the page does. */}
          <div>
            <h1 className="font-display text-[32px] font-medium leading-tight text-ink">{title}</h1>
            <p className="mt-2 text-[15px] leading-relaxed text-slate-600">{subtitle ?? t("tagline")}</p>
            <div className="mt-8">{children}</div>
            {footer && <p className="mt-8 border-t border-slate-200 pt-6 text-sm text-slate-600">{footer}</p>}
          </div>
        </main>
        <footer className="px-5 pb-6 sm:px-8">
          <Link href="/" className="inline-flex items-center gap-1.5 rounded text-sm text-slate-500 hover:text-slate-800">
            <ArrowLeftIcon size={16} />{t("backHome")}
          </Link>
        </footer>
      </div>
      {aside && <AuthAside />}
    </div>
  );
}

function AuthAside() {
  const { t } = useT();
  const steps = [
    { icon: CheckIcon, label: t("stepAssessment"), done: true },
    { icon: MapIcon, label: t("stepRoadmap"), done: true },
    { icon: BookIcon, label: t("stepCourses"), done: false },
    { icon: AwardIcon, label: t("stepCertificate"), done: false },
  ];
  return (
    <aside aria-hidden="true" className="light-scope relative hidden overflow-hidden bg-ink p-12 text-white dark:border-l dark:border-white/10 lg:flex lg:flex-col lg:justify-between">
      <div className="bg-grain pointer-events-none absolute inset-0 opacity-[0.35] invert" />
      <div className="pointer-events-none absolute -right-20 -top-20 h-80 w-80 rounded-full bg-brand-600/40 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -left-16 h-72 w-72 rounded-full bg-sun-500/20 blur-3xl" />
      <svg className="pointer-events-none absolute inset-x-0 top-1/2 h-64 w-full -translate-y-1/2 text-white/15" viewBox="0 0 600 240" preserveAspectRatio="none">
        <path d="M-10 210C120 210 140 120 260 120s140 70 230 70 90-120 130-170" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="2 10" strokeLinecap="round" />
      </svg>
      <p className="relative text-[11px] font-semibold uppercase tracking-[0.14em] text-sun-300">{t("tagline")}</p>
      <div className="relative max-w-md">
        <div className="mb-10 w-72 rounded-2xl border border-white/10 bg-white/[0.06] p-5 backdrop-blur-sm">
          <div className="mb-4 flex items-center gap-2 text-sm font-semibold"><SparklesIcon size={16} className="text-sun-300" />{t("mockRoadmap")}</div>
          <ul className="space-y-3">
            {steps.map((s) => (
              <li key={s.label} className="flex items-center gap-3 text-sm">
                <span className={`flex h-6 w-6 items-center justify-center rounded-full ${s.done ? "bg-sun-400 text-ink" : "border border-white/25 text-white/70"}`}><s.icon size={13} /></span>
                <span className={s.done ? "text-white/60" : "text-white"}>{s.label}</span>
              </li>
            ))}
          </ul>
        </div>
        <p className="font-display text-[40px] font-medium leading-[1.08] text-balance">{t("authAsideTitle")}</p>
        <p className="mt-4 text-base leading-relaxed text-white/70">{t("authAsideBody")}</p>
      </div>
    </aside>
  );
}
