"use client";
import { useEffect, useState } from "react";
import { LANDING_EN, type LandingCopy } from "@/lib/landing-content";
import { TEAM } from "@/lib/team";
import { EvidenceExplainer } from "@/components/evidence-explainer";
import Link from "next/link";
import { useT } from "@/lib/i18n";
import {
  ArrowRightIcon, AwardIcon, BookIcon, ChatIcon, CheckIcon, Logo, MapIcon, MenuIcon, ShieldIcon,
  TargetIcon, UserIcon, UsersIcon, XIcon,
} from "@/components/icons";
import { LanguageToggle } from "@/components/language-toggle";
import { ThemeToggle } from "@/components/theme-toggle";
import { Reveal } from "@/components/reveal";
import { VerifyForm } from "@/components/verify-form";
import { Alert, ButtonLink } from "@/components/ui";
import { PageTitle } from "@/lib/use-title";

// Kiswahili home-page copy is downloaded the first time someone picks Kiswahili.
let swCopy: LandingCopy | null = null;
function useLanding(): LandingCopy {
  const { lang } = useT();
  const [, loaded] = useState(0);
  useEffect(() => {
    if (lang !== "sw" || swCopy) return;
    import("@/lib/landing-content-sw").then((m) => { swCopy = m.default; loaded((n) => n + 1); }).catch(() => {});
  }, [lang]);
  return lang === "sw" && swCopy ? swCopy : LANDING_EN;
}

export default function Home() {
  // Signed-in visitors never see this page: the proxy (proxy.ts) sends them to the dashboard.
  // Not loading the Supabase client here keeps the first page light on slow connections.
  const { t } = useT();
  const c = useLanding();
  const [deleted, setDeleted] = useState(false);
  useEffect(() => { setDeleted(new URLSearchParams(window.location.search).get("deleted") === "1"); }, []);

  return (
    <div className="min-h-screen overflow-x-clip">
      <PageTitle />
      <SiteHeader c={c} />
      <main id="main">
        {deleted && <div className="mx-auto max-w-6xl px-4 pt-4 sm:px-6"><Alert tone="success" className="mx-auto max-w-xl">{t("accountDeleted")}</Alert></div>}
        <Hero c={c} />
        <Problem c={c} />
        <HowItWorks />
        <EvidenceLoop c={c} />
        <WhoItsFor />
        <Inside c={c} />
        <Facts />
        <WhatsNext c={c} />
        <Team c={c} />
        <ClosingCta />
      </main>
      <SiteFooter c={c} />
    </div>
  );
}

/* ---------------------------------------------------------------- header */

function SiteHeader({ c }: { c: LandingCopy }) {
  const { t } = useT();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  const links = [["#why", c.nav.why], ["#how", c.nav.how], ["#evidence", c.nav.evidence], ["#inside", c.nav.inside], ["#who", c.nav.who]] as const;

  return (
    <header className={`sticky top-[var(--demo-banner,0px)] z-40 transition-[background-color,border-color,box-shadow] duration-300 ${scrolled || open ? "border-b border-slate-200/80 bg-paper/90 backdrop-blur-md" : "border-b border-transparent"}`}>
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" aria-label="BLECA AI" className="rounded-lg"><Logo /></Link>
        <nav aria-label={t("menu")} className="hidden items-center gap-0.5 lg:flex">
          {links.map(([href, label]) => (
            <a key={href} href={href} className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-900/5 hover:text-slate-900">{label}</a>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <span className="flex items-center"><LanguageToggle /><ThemeToggle /></span>
          <Link href="/login" className="hidden rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-900/5 hover:text-slate-900 sm:inline-flex">{t("login")}</Link>
          <ButtonLink href="/signup" size="sm" className="hidden sm:inline-flex">{t("getStarted")}</ButtonLink>
          <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls="site-menu"
            aria-label={open ? t("closePanel") : t("openMenu")}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-700 hover:bg-slate-900/5 lg:hidden">
            {open ? <XIcon size={20} /> : <MenuIcon size={20} />}
          </button>
        </div>
      </div>
      {open && (
        <div id="site-menu" className="animate-fade-in border-t border-slate-200/80 px-4 pb-5 pt-2 lg:hidden">
          <nav aria-label={t("menu")} className="flex flex-col">
            {links.map(([href, label]) => (
              <a key={href} href={href} onClick={() => setOpen(false)} className="border-b border-slate-200/70 py-3.5 text-base font-medium text-slate-800">{label}</a>
            ))}
          </nav>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <ButtonLink href="/login" variant="outline">{t("login")}</ButtonLink>
            <ButtonLink href="/signup">{t("getStarted")}</ButtonLink>
          </div>
        </div>
      )}
    </header>
  );
}

/* ---------------------------------------------------------------- hero */

function Hero({ c }: { c: LandingCopy }) {
  const { t } = useT();
  return (
    <section className="relative">
      <div className="bg-grain pointer-events-none absolute inset-0 [mask-image:linear-gradient(to_bottom,black,transparent_85%)]" aria-hidden="true" />
      <div className="relative mx-auto grid max-w-6xl items-start gap-12 px-4 pb-16 pt-10 sm:px-6 sm:pt-14 lg:grid-cols-[1fr_1.02fr] lg:gap-12 lg:pb-24 lg:pt-20">
        {/* No entrance animation on the headline: it is the largest text, so it should show the moment the page arrives. */}
        <div className="lg:pt-6">
          <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white/70 px-3 py-1.5 text-[13px] font-medium text-slate-600">
            <span className="h-1.5 w-1.5 rounded-full bg-sun-500" aria-hidden="true" />{c.hero.by}
          </p>
          <h1 className="font-display text-[40px] font-medium leading-[1.04] text-ink text-balance sm:text-[54px] lg:text-[60px]">{c.hero.title}</h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-slate-600 text-pretty">{c.hero.body}</p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <ButtonLink href="/signup" size="lg">{t("getStarted")}<ArrowRightIcon size={18} className="transition-transform group-hover/btn:translate-x-0.5" /></ButtonLink>
            <ButtonLink href="/login" size="lg" variant="outline">{t("login")}</ButtonLink>
          </div>
          <ul className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-600">
            {c.hero.points.map((p) => (
              <li key={p} className="flex items-center gap-1.5"><CheckIcon size={16} className="text-brand-600" />{p}</li>
            ))}
          </ul>
        </div>
        <div className="relative mx-auto w-full max-w-[560px]">
          <div className="absolute -right-8 -top-8 h-48 w-48 rounded-full bg-sun-300/40 blur-3xl" aria-hidden="true" />
          <EvidenceExplainer samples={c.samples} copy={c.demo} />
        </div>
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------- problem */

function Problem({ c }: { c: LandingCopy }) {
  return (
    <section id="why" aria-labelledby="why-title" className="border-t border-slate-200/80 bg-white">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-20 sm:px-6 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16 lg:py-24">
        <Reveal>
          <h2 id="why-title" className="font-display text-4xl font-medium leading-[1.08] text-ink text-balance sm:text-[44px]">{c.why.title}</h2>
          <p className="mt-4 max-w-md text-lg leading-relaxed text-slate-600">{c.why.body}</p>
        </Reveal>
        <ul className="border-t border-slate-200">
          {c.why.items.map((item) => (
            <li key={item.title} className="grid gap-1.5 border-b border-slate-200 py-6 sm:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] sm:gap-8">
              <h3 className="font-display text-xl font-medium leading-snug text-ink">{item.title}</h3>
              <p className="text-[15px] leading-relaxed text-slate-600">{item.body}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------- how it works */

function HowItWorks() {
  const { t } = useT();
  const steps = [
    { icon: UserIcon, title: t("stepProfile"), body: t("how1") },
    { icon: TargetIcon, title: t("stepAssessment"), body: t("how2") },
    { icon: MapIcon, title: t("stepRoadmap"), body: t("how3") },
    { icon: BookIcon, title: t("stepCourses"), body: t("how4") },
    { icon: AwardIcon, title: t("stepCertificate"), body: t("how5") },
  ];
  return (
    <section id="how" aria-labelledby="how-title" className="border-t border-slate-200/80 bg-white">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-20 sm:px-6 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16 lg:py-28">
        <Reveal className="lg:sticky lg:top-28 lg:self-start">
          <p className="eyebrow mb-3">{t("howEyebrow")}</p>
          <h2 id="how-title" className="font-display text-4xl font-medium leading-[1.08] text-ink text-balance sm:text-[44px]">{t("howTitle")}</h2>
          <p className="mt-4 max-w-md text-lg leading-relaxed text-slate-600">{t("howBody")}</p>
        </Reveal>
        <ol className="relative">
          <span className="absolute bottom-10 left-[23px] top-10 w-px bg-gradient-to-b from-brand-200 via-brand-300 to-sun-300 sm:left-[27px]" aria-hidden="true" />
          {steps.map((s, i) => (
            <Reveal as="li" key={s.title} delay={i * 60} className="group relative flex gap-5 py-5 sm:gap-7">
              <span className={`relative z-10 flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border bg-white shadow-card transition-transform duration-300 group-hover:-translate-y-0.5 sm:h-14 sm:w-14 ${i === steps.length - 1 ? "border-sun-300 text-sun-700" : "border-slate-200 text-brand-700"}`}>
                <s.icon size={22} />
              </span>
              <div className="min-w-0 flex-1 border-b border-slate-200/80 pb-5 group-last:border-0">
                <p className="font-display text-sm font-medium tabular-nums text-slate-500">0{i + 1}</p>
                <h3 className="mt-0.5 text-lg font-semibold tracking-[-0.01em] text-slate-900">{s.title}</h3>
                <p className="mt-1 text-[15px] leading-relaxed text-slate-600">{s.body}</p>
              </div>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------- evidence loop */

function EvidenceLoop({ c }: { c: LandingCopy }) {
  const { t } = useT();
  return (
    <section id="evidence" aria-labelledby="evidence-title" className="bg-white px-3 pb-3 sm:px-4 sm:pb-4">
      <div className="light-scope relative overflow-hidden rounded-[28px] bg-ink text-white dark:ring-1 dark:ring-white/10">
        <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-brand-600/30 blur-3xl" aria-hidden="true" />
        <div className="relative mx-auto grid max-w-6xl gap-12 px-5 py-20 sm:px-8 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16 lg:py-28">
          <Reveal className="lg:sticky lg:top-28 lg:self-start">
            <p className="mb-3 inline-flex items-center gap-2 text-sm font-semibold text-sun-300"><ChatIcon size={16} />{t("tutor")}</p>
            <h2 id="evidence-title" className="font-display text-4xl font-medium leading-[1.08] text-balance sm:text-5xl">{c.loop.title}</h2>
            <p className="mt-5 max-w-lg text-lg leading-relaxed text-white/75">{c.loop.body}</p>
          </Reveal>
          <div>
            <ol className="relative">
              <span className="absolute bottom-6 left-[19px] top-6 w-px bg-gradient-to-b from-white/30 via-white/20 to-sun-400/70" aria-hidden="true" />
              {c.loop.steps.map((step, i) => (
                <li key={step.title} className="relative flex gap-5 pb-8 last:pb-6">
                  <span className={`relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold tabular-nums ${
                    i === c.loop.steps.length - 1 ? "bg-sun-400 text-night" : "border border-white/25 bg-ink text-white"}`}>{i + 1}</span>
                  <div className="pt-1.5">
                    <h3 className="text-lg font-semibold tracking-[-0.01em]">{step.title}</h3>
                    <p className="mt-1 max-w-md text-[15px] leading-relaxed text-white/70">{step.body}</p>
                  </div>
                </li>
              ))}
            </ol>
            <p className="ml-[60px] flex items-start gap-2 border-t border-white/15 pt-5 text-[15px] font-medium text-sun-300">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="mt-0.5 shrink-0" aria-hidden="true">
                <path d="M4 12a8 8 0 1 0 2.3-5.7" /><path d="M4 4v4h4" />
              </svg>
              {c.loop.closing}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------- audiences */

function WhoItsFor() {
  const { t } = useT();
  const groups = [
    { icon: BookIcon, title: t("whoLearners"), items: [t("whoL1"), t("whoL2"), t("whoL3")] },
    { icon: UsersIcon, title: t("whoMentors"), items: [t("whoM1"), t("whoM2"), t("whoM3")] },
    { icon: ShieldIcon, title: t("whoStaff"), items: [t("whoS1"), t("whoS2"), t("whoS3")] },
  ];
  return (
    <section id="who" aria-labelledby="who-title" className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:py-28">
      <Reveal className="max-w-2xl">
        <p className="eyebrow mb-3">{t("whoEyebrow")}</p>
        <h2 id="who-title" className="font-display text-4xl font-medium leading-[1.08] text-ink text-balance sm:text-[44px]">{t("whoTitle")}</h2>
      </Reveal>
      <div className="mt-12 grid border-y border-slate-200 md:grid-cols-3 md:divide-x md:divide-slate-200">
        {groups.map((g, i) => (
          <Reveal key={g.title} delay={i * 80} className="border-b border-slate-200 py-8 last:border-b-0 md:border-b-0 md:px-8 md:first:pl-0 md:last:pr-0">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-700 text-white shadow-card"><g.icon size={20} /></span>
            <h3 className="mt-5 font-display text-2xl font-medium text-ink">{g.title}</h3>
            <ul className="mt-4 space-y-3">
              {g.items.map((item) => (
                <li key={item} className="flex gap-2.5 text-[15px] leading-relaxed text-slate-700">
                  <CheckIcon size={18} className="mt-0.5 shrink-0 text-brand-600" />{item}
                </li>
              ))}
            </ul>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------- facts */

function Facts() {
  const { t } = useT();
  // Facts about how the platform works, not invented usage numbers.
  const facts = [["2", t("fact1")], ["5", t("fact2")], [t("fact3Value"), t("fact3")], [t("fact4Value"), t("fact4")]];
  return (
    <section aria-label={t("tagline")} className="bg-sun-50/70">
      <dl className="mx-auto grid max-w-6xl grid-cols-2 gap-y-10 px-4 py-14 sm:px-6 lg:grid-cols-4 lg:py-16">
        {facts.map(([value, label], i) => (
          <Reveal key={label} delay={i * 60} className="pr-4 lg:border-l lg:border-sun-200 lg:px-6 lg:first:border-l-0 lg:first:pl-0">
            <dt className="sr-only">{label}</dt>
            <dd>
              <span className="block font-display text-[44px] font-medium leading-none text-ink sm:text-5xl">{value}</span>
              <span className="mt-3 block max-w-[16rem] text-sm leading-relaxed text-slate-700">{label}</span>
            </dd>
          </Reveal>
        ))}
      </dl>
    </section>
  );
}

/* ---------------------------------------------------------------- under the hood */

function Inside({ c }: { c: LandingCopy }) {
  return (
    <section id="inside" aria-labelledby="inside-title" className="border-t border-slate-200/80 bg-white">
      <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:py-28">
        <Reveal className="max-w-2xl">
          <h2 id="inside-title" className="font-display text-4xl font-medium leading-[1.08] text-ink text-balance sm:text-[44px]">{c.inside.title}</h2>
          <p className="mt-4 text-lg leading-relaxed text-slate-600">{c.inside.body}</p>
        </Reveal>
        {/* One request's path, left to right: browser, API, data and AI. */}
        <ol className="mt-12 grid overflow-hidden rounded-2xl border border-slate-200 bg-paper lg:grid-cols-3">
          {c.inside.tiers.map((tier, i) => (
            <li key={tier.name} className="relative border-b border-slate-200 p-6 last:border-b-0 sm:p-8 lg:border-b-0 lg:border-r lg:last:border-r-0">
              <div className="flex items-center gap-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-700 text-sm font-semibold tabular-nums text-white">{i + 1}</span>
                <h3 className="font-display text-2xl font-medium text-ink">{tier.name}</h3>
              </div>
              <ul className="mt-5 space-y-2.5">
                {tier.items.map((item) => <li key={item} className="text-[15px] leading-relaxed text-slate-700">{item}</li>)}
              </ul>
              {i < c.inside.tiers.length - 1 && (
                <span className="absolute -right-3 top-1/2 z-10 hidden h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200 bg-white text-brand-700 lg:flex" aria-hidden="true">
                  <ArrowRightIcon size={13} />
                </span>
              )}
            </li>
          ))}
        </ol>
        <div className="mt-12 grid gap-6 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16">
          <h3 className="flex items-center gap-2.5 self-start font-display text-2xl font-medium text-ink"><ShieldIcon size={22} className="text-brand-700" />{c.inside.safeguardsTitle}</h3>
          <ul className="space-y-3">
            {c.inside.safeguards.map((g) => (
              <li key={g} className="flex gap-2.5 text-[15px] leading-relaxed text-slate-700"><CheckIcon size={18} className="mt-0.5 shrink-0 text-brand-600" />{g}</li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------- what's next */

function WhatsNext({ c }: { c: LandingCopy }) {
  const cols = [[c.next.nowLabel, c.next.now, true], [c.next.nextLabel, c.next.later, false]] as const;
  return (
    <section id="next" aria-labelledby="next-title" className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:py-24">
      <Reveal className="max-w-2xl">
        <h2 id="next-title" className="font-display text-4xl font-medium leading-[1.08] text-ink text-balance sm:text-[44px]">{c.next.title}</h2>
        <p className="mt-4 text-lg leading-relaxed text-slate-600">{c.next.body}</p>
      </Reveal>
      <div className="mt-10 grid gap-10 md:grid-cols-2 md:gap-12">
        {cols.map(([label, items, shipped]) => (
          <div key={label}>
            <h3 className={`flex items-center gap-2 border-b-2 pb-3 text-base font-semibold ${shipped ? "border-brand-700 text-brand-800" : "border-dashed border-sun-400 text-sun-800"}`}>
              <span className={`h-2.5 w-2.5 rounded-full ${shipped ? "bg-brand-700" : "border-2 border-sun-500"}`} aria-hidden="true" />{label}
            </h3>
            <ul className="mt-4 space-y-3">
              {items.map((item) => <li key={item} className="text-[15px] leading-relaxed text-slate-700">{item}</li>)}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------- team (only real people, from lib/team.ts) */

function Team({ c }: { c: LandingCopy }) {
  if (!TEAM.length) return null;
  return (
    <section id="team" aria-labelledby="team-title" className="border-t border-slate-200/80 bg-white">
      <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <h2 id="team-title" className="font-display text-4xl font-medium text-ink">{c.team.title}</h2>
        <p className="mt-3 text-lg text-slate-600">{c.team.body}</p>
        <ul className="mt-10 grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
          {TEAM.map((m) => (
            <li key={m.name} className="border-t border-slate-200 pt-4">
              <p className="font-semibold text-slate-900">{m.name}</p>
              <p className="text-sm text-brand-700">{m.role}</p>
              {m.focus && <p className="mt-1 text-sm text-slate-600">{m.focus}</p>}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------- CTA + verify */

function ClosingCta() {
  const { t } = useT();
  return (
    <section className="mx-auto grid max-w-6xl gap-4 px-4 py-20 sm:px-6 lg:grid-cols-[1.4fr_1fr] lg:py-24">
      <Reveal className="light-scope relative overflow-hidden rounded-3xl bg-brand-700 p-8 text-white dark:ring-1 dark:ring-white/10 sm:p-12">
        <svg className="pointer-events-none absolute bottom-6 right-6 h-40 w-40 text-white/15 sm:h-48 sm:w-48" viewBox="0 0 32 32" aria-hidden="true">
          <path d="M3 28c4.5 0 5.8-6 10.3-6s5 3.6 8.6 3.6c3.4 0 3.6-9 6.1-16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="28" cy="7" r="3" fill="#f5a524" opacity="0.8" />
        </svg>
        <h2 className="relative max-w-md font-display text-4xl font-medium leading-[1.08] text-balance sm:text-5xl">{t("ctaTitle")}</h2>
        <p className="relative mt-4 max-w-md text-lg leading-relaxed text-white/80">{t("ctaBody")}</p>
        <div className="relative mt-8 flex flex-col gap-3 sm:flex-row">
          <ButtonLink href="/signup" size="lg" variant="inverse">{t("getStarted")}<ArrowRightIcon size={18} className="transition-transform group-hover/btn:translate-x-0.5" /></ButtonLink>
          <Link href="/login" className="inline-flex min-h-[50px] items-center justify-center rounded-lg px-4 text-[15px] font-semibold text-white underline-offset-4 hover:underline">{t("haveAccount")} {t("login")}</Link>
        </div>
      </Reveal>
      <Reveal delay={100} className="rounded-3xl border border-slate-200 bg-white p-8 shadow-card sm:p-10">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-sun-100 text-sun-700"><AwardIcon size={22} /></span>
        <h2 className="mt-5 font-display text-2xl font-medium text-ink">{t("verifyBandTitle")}</h2>
        <p className="mb-6 mt-2 text-[15px] leading-relaxed text-slate-600">{t("verifyBandBody")}</p>
        <VerifyForm />
      </Reveal>
    </section>
  );
}

/* ---------------------------------------------------------------- footer */

function SiteFooter({ c }: { c: LandingCopy }) {
  const { t } = useT();
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1.6fr_1fr_1fr]">
        <div>
          <Logo />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-slate-600">{t("tagline")} {t("footerMade")}</p>
          <p className="mt-3 max-w-xs text-sm font-medium text-slate-800">{c.footer.madeBy}</p>
          <div className="mt-5 flex items-center"><LanguageToggle /><ThemeToggle /></div>
        </div>
        <nav aria-label={t("footerProduct")}>
          <h2 className="eyebrow mb-4">{t("footerProduct")}</h2>
          <ul className="space-y-2.5 text-sm">
            <li><Link href="/signup" className="text-slate-700 hover:text-brand-700">{t("signup")}</Link></li>
            <li><Link href="/login" className="text-slate-700 hover:text-brand-700">{t("login")}</Link></li>
            <li><a href="#how" className="text-slate-700 hover:text-brand-700">{c.nav.how}</a></li>
            <li><a href="#evidence" className="text-slate-700 hover:text-brand-700">{c.nav.evidence}</a></li>
            <li><a href="#inside" className="text-slate-700 hover:text-brand-700">{c.nav.inside}</a></li>
          </ul>
        </nav>
        <nav aria-label={t("footerLegal")}>
          <h2 className="eyebrow mb-4">{t("footerLegal")}</h2>
          <ul className="space-y-2.5 text-sm">
            <li><Link href="/verify" className="text-slate-700 hover:text-brand-700">{t("verifyTitle")}</Link></li>
            <li><Link href="/privacy" className="text-slate-700 hover:text-brand-700">{t("privacyNotice")}</Link></li>
          </ul>
        </nav>
      </div>
      <div className="border-t border-slate-200/80">
        <p className="mx-auto max-w-6xl px-4 py-6 text-xs text-slate-500 sm:px-6">© {new Date().getFullYear()} BLECA SMARTLABS</p>
      </div>
    </footer>
  );
}
