"use client";
import Link from "next/link";
import { formatDate } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { PRIVACY, PRIVACY_UPDATED } from "@/lib/privacy-content";
import { PageTitle } from "@/lib/use-title";
import { Logo } from "@/components/icons";
import { LanguageToggle } from "@/components/language-toggle";
import { ThemeToggle } from "@/components/theme-toggle";

export default function PrivacyPage() {
  const { t, lang } = useT();
  const content = PRIVACY[lang];
  const contact = process.env.NEXT_PUBLIC_PRIVACY_CONTACT;
  return (
    <div className="min-h-screen bg-slate-50">
      <PageTitle title={t("privacyNotice")} />
      <header className="mx-auto flex max-w-3xl items-center justify-between px-4 py-4">
        <Link href="/" aria-label="BLECA AI"><Logo /></Link>
        <span className="flex items-center"><LanguageToggle /><ThemeToggle /></span>
      </header>
      <main id="main" className="mx-auto max-w-3xl space-y-6 px-4 pb-16">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{t("privacyNotice")}</h1>
          <p className="mt-1 text-sm text-slate-600">{t("lastUpdated").replace("{date}", formatDate(PRIVACY_UPDATED, lang))}</p>
        </div>
        <p className="text-slate-700">{content.intro}</p>
        {content.sections.map((section) => (
          <section key={section.title} className="space-y-2">
            <h2 className="text-lg font-semibold">{section.title}</h2>
            <ul className="list-disc space-y-1.5 pl-5 text-slate-700">{section.body.map((line) => <li key={line}>{line}</li>)}</ul>
          </section>
        ))}
        {contact && (
          <p className="rounded-xl border border-slate-200 bg-white p-4 text-sm">
            {t("privacyContact").split("{email}")[0]}<a className="font-medium text-brand-700 underline" href={`mailto:${contact}`}>{contact}</a>
          </p>
        )}
      </main>
    </div>
  );
}
