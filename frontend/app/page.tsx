"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useT } from "@/lib/i18n";
import {
  ArrowRightIcon, AwardIcon, BookIcon, ChatIcon, CheckIcon, ClipboardIcon, Logo, MapIcon, MenuIcon, ShieldIcon,
  SparklesIcon, TargetIcon, UserIcon, UsersIcon, XIcon,
} from "@/components/icons";
import { LanguageToggle } from "@/components/language-toggle";
import { ThemeToggle } from "@/components/theme-toggle";
import { Reveal } from "@/components/reveal";
import { VerifyForm } from "@/components/verify-form";
import { Alert, Badge, ButtonLink } from "@/components/ui";
import { PageTitle } from "@/lib/use-title";

export default function Home() {
  // Signed-in visitors never see this page: the middleware sends them to the dashboard.
  // Not loading the Supabase client here keeps the first page light on slow connections.
  const { t } = useT();
  const [deleted, setDeleted] = useState(false);
  useEffect(() => { setDeleted(new URLSearchParams(window.location.search).get("deleted") === "1"); }, []);

  return (
    <div className="min-h-screen overflow-x-clip">
      <PageTitle />
      <SiteHeader />
      <main id="main">
        {deleted && <div className="mx-auto max-w-6xl px-4 pt-4 sm:px-6"><Alert tone="success" className="mx-auto max-w-xl">{t("accountDeleted")}</Alert></div>}
        <Hero />
        <HowItWorks />
        <TutorSpotlight />
        <WhoItsFor />
        <Facts />
        <ClosingCta />
      </main>
      <SiteFooter />
    </div>
  );
}

/* ---------------------------------------------------------------- header */

function SiteHeader() {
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
  const links = [["#how", t("navHow")], ["#tutor", t("tutor")], ["#who", t("navWho")]] as const;

  return (
    <header className={`sticky top-[var(--demo-banner,0px)] z-40 transition-[background-color,border-color,box-shadow] duration-300 ${scrolled || open ? "border-b border-slate-200/80 bg-paper/90 backdrop-blur-md" : "border-b border-transparent"}`}>
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" aria-label="BLECA AI" className="rounded-lg"><Logo /></Link>
        <nav aria-label={t("menu")} className="hidden items-center gap-1 md:flex">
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
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-700 hover:bg-slate-900/5 md:hidden">
            {open ? <XIcon size={20} /> : <MenuIcon size={20} />}
          </button>
        </div>
      </div>
      {open && (
        <div id="site-menu" className="animate-fade-in border-t border-slate-200/80 px-4 pb-5 pt-2 md:hidden">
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

function Hero() {
  const { t } = useT();
  return (
    <section className="relative">
      <div className="bg-grain pointer-events-none absolute inset-0 [mask-image:linear-gradient(to_bottom,black,transparent_85%)]" aria-hidden="true" />
      <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 pb-16 pt-10 sm:px-6 sm:pt-16 lg:grid-cols-[1.05fr_1fr] lg:gap-10 lg:pb-24 lg:pt-20">
        {/* No entrance animation on the headline: it is the largest text, so it should show the moment the page arrives. */}
        <div>
          <p className="eyebrow mb-5 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white/70 px-3 py-1.5 !text-slate-600">
            <span className="h-1.5 w-1.5 rounded-full bg-sun-500" aria-hidden="true" />{t("heroEyebrow")}
          </p>
          <h1 className="font-display text-[42px] font-medium leading-[1.02] text-ink text-balance sm:text-[56px] lg:text-[64px]">
            {t("heroTitleA")}{" "}
            <span className="relative inline-block whitespace-nowrap text-brand-700">
              {t("heroTitleB")}
              <svg viewBox="0 0 300 18" preserveAspectRatio="none" aria-hidden="true" className="absolute -bottom-1.5 left-0 h-3 w-full sm:-bottom-2 sm:h-4">
                <path d="M3 13C60 5 140 3 297 8" fill="none" stroke="#f5a524" strokeWidth="5" strokeLinecap="round" pathLength={1}
                  className="animate-draw-line" style={{ strokeDasharray: 1, "--len": 1 } as React.CSSProperties} />
              </svg>
            </span>{" "}
            {t("heroTitleC")}
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-slate-600 text-pretty">{t("heroBody")}</p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <ButtonLink href="/signup" size="lg">{t("getStarted")}<ArrowRightIcon size={18} className="transition-transform group-hover/btn:translate-x-0.5" /></ButtonLink>
            <ButtonLink href="/login" size="lg" variant="outline">{t("login")}</ButtonLink>
          </div>
          <ul className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-600">
            {[t("heroPoint1"), t("heroPoint2"), t("heroPoint3")].map((p) => (
              <li key={p} className="flex items-center gap-1.5"><CheckIcon size={16} className="text-brand-600" />{p}</li>
            ))}
          </ul>
        </div>
        <HeroPreview />
      </div>
    </section>
  );
}

/** An illustration built from the real interface: a roadmap and a cited tutor answer. */
function HeroPreview() {
  const { t } = useT();
  const steps = [
    { label: t("stepProfile"), state: "done" },
    { label: t("stepAssessment"), state: "done" },
    { label: t("stepRoadmap"), state: "done" },
    { label: t("mockCourse"), state: "now" },
    { label: t("stepCertificate"), state: "next" },
  ] as const;
  return (
    <div role="img" aria-label={t("heroPreviewLabel")} className="relative mx-auto w-full max-w-[520px] animate-fade-in">
      <div className="absolute -right-6 -top-8 h-40 w-40 rounded-full bg-sun-300/50 blur-2xl sm:h-56 sm:w-56" aria-hidden="true" />
      <div className="absolute -bottom-4 -left-8 h-48 w-48 rounded-full bg-brand-200/50 blur-3xl" aria-hidden="true" />

      {/* Roadmap card */}
      <div className="relative ml-auto w-[90%] rounded-2xl border border-slate-200 bg-white p-5 pb-20 shadow-pop sm:p-6 sm:pb-20">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900"><MapIcon size={18} className="text-brand-700" />{t("mockRoadmap")}</div>
          <span className="rounded-full bg-brand-50 px-2 py-0.5 text-xs font-semibold tabular-nums text-brand-800">3 / 5</span>
        </div>
        <ol className="relative mt-5 space-y-3.5">
          <span className="absolute bottom-3 left-[13px] top-3 w-px bg-slate-200" aria-hidden="true" />
          {steps.map((s, i) => (
            <li key={i} className="relative flex items-center gap-3">
              <span className={`relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                s.state === "done" ? "bg-brand-700 text-white" : s.state === "now" ? "bg-white text-brand-700 ring-2 ring-brand-600" : "bg-sun-100 text-sun-700"}`}>
                {s.state === "done" ? <CheckIcon size={14} /> : s.state === "now" ? i + 1 : <AwardIcon size={14} />}
                {s.state === "now" && <span className="absolute inset-0 animate-ping rounded-full ring-2 ring-brand-400/60 motion-reduce:hidden" />}
              </span>
              <span className={`text-sm ${s.state === "done" ? "text-slate-500 line-through decoration-slate-300" : "font-semibold text-slate-900"}`}>{s.label}</span>
              {s.state === "now" && <span className="ml-auto h-1.5 w-20 overflow-hidden rounded-full bg-slate-200"><span className="block h-full w-2/3 rounded-full bg-brand-600" /></span>}
            </li>
          ))}
        </ol>
      </div>

      {/* Tutor answer card */}
      <div className="relative z-10 -mt-11 w-[84%] animate-float rounded-2xl border border-slate-200 bg-white p-4 shadow-pop motion-reduce:animate-none lg:-ml-6">
        <div className="mb-3 ml-auto w-fit rounded-2xl rounded-br-md bg-brand-700 px-3 py-1.5 text-[13px] font-medium text-white">{t("mockQuestion")}</div>
        <div className="flex gap-2.5">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-100 text-brand-700"><SparklesIcon size={14} /></span>
          <div className="min-w-0 space-y-2">
            <p className="text-[13px] leading-relaxed text-slate-700">{t("mockAnswer")}</p>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="green">{t("fromMaterials")}</Badge>
              <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-700"><BookIcon size={12} />{t("mockSource")}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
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

/* ---------------------------------------------------------------- tutor */

function TutorSpotlight() {
  const { t } = useT();
  const points = [t("tutorPoint1"), t("tutorPoint2"), t("tutorPoint3"), t("tutorPoint4")];
  return (
    <section id="tutor" aria-labelledby="tutor-title" className="bg-white px-3 pb-3 sm:px-4 sm:pb-4">
      <div className="light-scope relative overflow-hidden rounded-[28px] bg-ink text-white dark:ring-1 dark:ring-white/10">
        <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-brand-600/30 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-32 left-1/3 h-72 w-72 rounded-full bg-sun-500/10 blur-3xl" aria-hidden="true" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-5 py-20 sm:px-8 lg:grid-cols-2 lg:gap-16 lg:py-28">
          <Reveal>
            <p className="mb-3 inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-sun-300"><ChatIcon size={14} />{t("tutor")}</p>
            <h2 id="tutor-title" className="font-display text-4xl font-medium leading-[1.08] text-balance sm:text-5xl">{t("tutorTitle")}</h2>
            <p className="mt-5 max-w-lg text-lg leading-relaxed text-white/75">{t("tutorBody")}</p>
            <ul className="mt-8 space-y-3.5">
              {points.map((p) => (
                <li key={p} className="flex gap-3 text-[15px] leading-relaxed text-white/90">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-sun-400 text-ink"><CheckIcon size={12} strokeWidth={2.6} /></span>{p}
                </li>
              ))}
            </ul>
          </Reveal>
          <Reveal delay={120}>
            <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3 shadow-pop backdrop-blur-sm sm:p-4" aria-hidden="true">
              <div className="flex items-center gap-1.5 px-1 pb-3">
                <span className="h-2.5 w-2.5 rounded-full bg-white/20" /><span className="h-2.5 w-2.5 rounded-full bg-white/20" /><span className="h-2.5 w-2.5 rounded-full bg-white/20" />
              </div>
              <div className="space-y-3 rounded-xl bg-paper p-4 text-slate-900 sm:p-5">
                <div className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-brand-700 px-4 py-2.5 text-sm text-white">{t("mockQuestion")}</div>
                <div className="flex gap-2.5">
                  <span className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-100 text-brand-700"><SparklesIcon size={16} /></span>
                  <div className="min-w-0 flex-1 space-y-3 rounded-2xl rounded-tl-md border border-slate-200 bg-white px-4 py-3">
                    <p className="text-sm leading-relaxed text-slate-800">{t("mockAnswer")}</p>
                    <pre className="overflow-hidden rounded-lg bg-ink px-3 py-2 font-mono text-xs text-slate-100">age = 21{"\n"}print(age)</pre>
                    <div className="flex items-center justify-between gap-2">
                      <Badge tone="green">{t("fromMaterials")}</Badge>
                      <span className="inline-flex items-center gap-1 text-xs text-slate-500"><ClipboardIcon size={13} />{t("copyAnswer")}</span>
                    </div>
                    <div className="space-y-1.5 border-t border-slate-100 pt-3">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{t("sources")}</p>
                      <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs">
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-brand-100 text-[10px] font-bold text-brand-800">1</span>
                        <span className="font-medium text-slate-800">{t("mockSource")}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </Reveal>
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

function SiteFooter() {
  const { t } = useT();
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1.6fr_1fr_1fr]">
        <div>
          <Logo />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-slate-600">{t("tagline")} {t("footerMade")}</p>
          <div className="mt-5 flex items-center"><LanguageToggle /><ThemeToggle /></div>
        </div>
        <nav aria-label={t("footerProduct")}>
          <h2 className="eyebrow mb-4">{t("footerProduct")}</h2>
          <ul className="space-y-2.5 text-sm">
            <li><Link href="/signup" className="text-slate-700 hover:text-brand-700">{t("signup")}</Link></li>
            <li><Link href="/login" className="text-slate-700 hover:text-brand-700">{t("login")}</Link></li>
            <li><a href="#how" className="text-slate-700 hover:text-brand-700">{t("navHow")}</a></li>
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
        <p className="mx-auto max-w-6xl px-4 py-6 text-xs text-slate-500 sm:px-6">© {new Date().getFullYear()} BLECA AI</p>
      </div>
    </footer>
  );
}
