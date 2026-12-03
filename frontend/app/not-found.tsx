"use client";
import Link from "next/link";
import { useT } from "@/lib/i18n";
import { PageTitle } from "@/lib/use-title";
import { Logo } from "@/components/icons";
import { ButtonLink } from "@/components/ui";

export default function NotFound() {
  const { t } = useT();
  return (
    <div className="flex min-h-screen flex-col">
      <PageTitle title={t("notFoundTitle")} />
      <header className="px-5 py-5 sm:px-8"><Link href="/" aria-label="BLECA AI" className="rounded-lg"><Logo /></Link></header>
      <main id="main" className="mx-auto flex max-w-lg flex-1 flex-col items-center justify-center px-6 pb-24 text-center">
        <svg viewBox="0 0 220 90" className="mb-8 w-56 text-brand-600" aria-hidden="true">
          <path d="M10 70C50 70 55 30 95 30s45 35 70 35" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeDasharray="1 9" />
          <circle cx="10" cy="70" r="6" fill="#155a44" />
          <path d="M172 52l16 16M188 52l-16 16" stroke="#e08b0b" strokeWidth="4" strokeLinecap="round" />
        </svg>
        <p className="font-display text-6xl font-medium text-slate-300" aria-hidden="true">404</p>
        <h1 className="mt-3 font-display text-3xl font-medium text-ink text-balance">{t("notFoundTitle")}</h1>
        <p className="mt-3 text-[15px] leading-relaxed text-slate-600">{t("notFoundBody")}</p>
        <ButtonLink href="/" className="mt-8">{t("goHome")}</ButtonLink>
      </main>
    </div>
  );
}
