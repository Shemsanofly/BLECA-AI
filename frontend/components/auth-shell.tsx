"use client";
import Link from "next/link";
import { useT, type Dictionary } from "@/lib/i18n";
import { PageTitle } from "@/lib/use-title";
import { ArrowLeftIcon, Logo } from "./icons";
import { LanguageToggle } from "./language-toggle";
import { ThemeToggle } from "./theme-toggle";
import { LearningRoute, type RouteStop } from "./learning-route";

type Variant = "signup" | "login";

/** Sign-in, sign-up, password and verification screens: the form on the left, the brand route on wide screens.
 *  Both columns fit one screen (below the demo banner, when there is one), so nothing important sits below the fold. */
export function AuthShell({ title, subtitle, children, footer, aside = true, variant = "login" }:
  { title: string; subtitle?: string; children: React.ReactNode; footer?: React.ReactNode; aside?: boolean; variant?: Variant }) {
  const { t } = useT();
  return (
    <div className={`grid bg-white ${aside ? "lg:grid-cols-[minmax(0,1fr)_minmax(0,0.95fr)]" : ""}`}>
      <PageTitle title={title} />
      <div className="flex min-h-[calc(100dvh-var(--demo-banner,0px))] flex-col">
        <header className="flex items-center justify-between px-5 py-4 sm:px-8">
          <Link href="/" aria-label="BLECA AI" className="rounded-lg"><Logo /></Link>
          <span className="flex items-center"><LanguageToggle /><ThemeToggle /></span>
        </header>
        <main id="main" className="mx-auto flex w-full max-w-[420px] flex-1 flex-col justify-center px-5 py-6">
          {/* Shown at once, without an entrance animation, so the title appears as soon as the page does. */}
          <div>
            <h1 className="font-display text-[clamp(28px,4.2vh,36px)] font-medium leading-[1.1] tracking-[-0.01em] text-ink">{title}</h1>
            <p className="mt-2 text-[15px] leading-relaxed text-slate-600">{subtitle ?? t("tagline")}</p>
            <div className="mt-[clamp(20px,3.5vh,32px)]">{children}</div>
            {footer && <p className="mt-[clamp(20px,3.5vh,32px)] border-t border-slate-200 pt-5 text-sm text-slate-600">{footer}</p>}
          </div>
        </main>
        <footer className="px-5 pb-5 sm:px-8">
          <Link href="/" className="inline-flex items-center gap-1.5 rounded text-sm text-slate-500 hover:text-slate-800">
            <ArrowLeftIcon size={16} />{t("backHome")}
          </Link>
        </footer>
      </div>
      {aside && <AuthAside variant={variant} />}
    </div>
  );
}

/* ------------------------------------------------------------------ the brand panel */

// Top to bottom: the route climbs from where the visitor is towards the certificate.
const STEPS: [keyof Dictionary, keyof Dictionary][] = [
  ["stepCourses", "how4"], ["stepRoadmap", "how3"], ["stepAssessment", "how2"],
];

function AuthAside({ variant }: { variant: Variant }) {
  const { t } = useT();
  const signup = variant === "signup";
  const stops: RouteStop[] = [
    { key: "certificate", title: t("stepCertificate"), body: t("how5"), state: "sun" },
    ...STEPS.map(([title, body]): RouteStop => ({ key: title, title: t(title), body: t(body), state: "todo" })),
    ...(signup ? [{ key: "here", title: t("signupTitle"), state: "here", tag: t("youAreHere") } as RouteStop] : []),
  ];
  return (
    <aside aria-hidden="true"
      className="light-scope relative hidden self-start overflow-hidden bg-ink text-white dark:border-l dark:border-white/10 lg:sticky lg:top-[var(--demo-banner,0px)] lg:flex lg:h-[calc(100dvh-var(--demo-banner,0px))] lg:flex-col lg:justify-center lg:gap-[clamp(24px,5vh,48px)] lg:px-[clamp(40px,4vw,64px)] lg:py-[clamp(28px,6vh,56px)]">
      <div className="bg-grain pointer-events-none absolute inset-0 opacity-[0.3] invert" />
      {/* The sun's glow sits behind the top of the route. */}
      <div className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-sun-500/25 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 -left-24 h-96 w-96 rounded-full bg-brand-600/35 blur-3xl" />

      <div className="relative max-w-[30rem]">
        <p className="font-display text-[clamp(30px,4.6vh,44px)] font-medium leading-[1.06] tracking-[-0.015em] text-balance">
          {t(signup ? "signupAsideTitle" : "authAsideTitle")}
        </p>
        <p className="mt-3 max-w-[26rem] text-[15px] leading-relaxed text-white/70">{t(signup ? "signupAsideBody" : "authAsideBody")}</p>
      </div>

      <LearningRoute decorative stops={stops} className="h-[clamp(220px,44vh,380px)] max-w-[30rem]" />
    </aside>
  );
}
