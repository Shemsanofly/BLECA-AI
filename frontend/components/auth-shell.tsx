"use client";
import Link from "next/link";
import { useT, type Dictionary } from "@/lib/i18n";
import { PageTitle } from "@/lib/use-title";
import { ArrowLeftIcon, Logo } from "./icons";
import { LanguageToggle } from "./language-toggle";
import { ThemeToggle } from "./theme-toggle";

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

/* ------------------------------------------------------------------ the route */

type Stop = { title: keyof Dictionary; body?: keyof Dictionary; kind: "sun" | "stop" | "here" };

// Top to bottom: the route climbs from where the visitor is towards the marigold sun, as in the logo.
const ROUTE: Stop[] = [
  { title: "stepCertificate", body: "how5", kind: "sun" },
  { title: "stepCourses", body: "how4", kind: "stop" },
  { title: "stepRoadmap", body: "how3", kind: "stop" },
  { title: "stepAssessment", body: "how2", kind: "stop" },
];
// Horizontal position of each stop's dot inside the 64 px gutter, top to bottom, so the line winds.
const X = [40, 16, 36, 14, 30];
const GUTTER = 64;

/** A smooth line through the dots, drawn bottom to top. y is in percent of the route's height. */
function routePath(xs: number[]) {
  const n = xs.length;
  const pts = xs.map((x, i) => [x, ((i + 0.5) / n) * 100] as const).reverse();
  const tail: readonly [number, number] = [pts[0][0] - 8, 100];
  let d = `M${tail[0]} ${tail[1]}`;
  let prev: readonly [number, number] = tail;
  for (const p of pts) {
    const ym = (prev[1] + p[1]) / 2;
    d += ` C${prev[0]} ${ym} ${p[0]} ${ym} ${p[0]} ${p[1]}`;
    prev = p;
  }
  return d;
}

function AuthAside({ variant }: { variant: Variant }) {
  const { t } = useT();
  const signup = variant === "signup";
  const stops: Stop[] = signup ? [...ROUTE, { title: "signupTitle", kind: "here" }] : ROUTE;
  const xs = X.slice(0, stops.length);
  const n = stops.length;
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

      <div className="relative grid h-[clamp(220px,44vh,380px)] max-w-[30rem]" style={{ gridTemplateRows: `repeat(${n}, minmax(0, 1fr))` }}>
        <svg className="animate-reveal-up pointer-events-none absolute inset-y-0 left-0 h-full" width={GUTTER} viewBox={`0 0 ${GUTTER} 100`} preserveAspectRatio="none">
          <path d={routePath(xs)} fill="none" stroke="currentColor" className="text-white/35" strokeWidth="2" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        </svg>
        {stops.map((s, i) => (
          <div key={s.title} className="relative flex min-h-0 items-center" style={{ paddingLeft: GUTTER + 12 }}>
            <Dot kind={s.kind} x={xs[i]} delay={0.25 + (n - 1 - i) * 0.12} />
            <div className="min-w-0">
              <p className={`text-[15px] font-medium leading-snug ${s.kind === "sun" ? "text-sun-300" : "text-white"}`}>
                {t(s.title)}
                {s.kind === "here" && <span className="ml-2 rounded-full bg-white/10 px-2 py-0.5 text-[12px] font-medium text-white/80">{t("youAreHere")}</span>}
              </p>
              {s.body && <p className="mt-0.5 hidden text-[13px] leading-snug text-white/55 min-[1200px]:line-clamp-1 [@media(max-height:560px)]:!hidden">{t(s.body)}</p>}
            </div>
          </div>
        ))}
      </div>
    </aside>
  );
}

function Dot({ kind, x, delay }: { kind: Stop["kind"]; x: number; delay: number }) {
  const base = "animate-pop absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full";
  const style = { left: x, animationDelay: `${delay}s` };
  if (kind === "sun") return <span style={style} className={`${base} h-6 w-6 bg-sun-400 shadow-[0_0_0_6px_rgba(245,165,36,0.18),0_0_32px_rgba(245,165,36,0.55)]`} />;
  if (kind === "here") return <span style={style} className={`${base} h-3.5 w-3.5 bg-white shadow-[0_0_0_5px_rgba(255,255,255,0.16)]`} />;
  return <span style={style} className={`${base} h-3 w-3 border-2 border-white/70 bg-ink`} />;
}
