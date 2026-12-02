"use client";
import Link from "next/link";
import { useT } from "@/lib/i18n";
import { PageTitle } from "@/lib/use-title";
import { Logo } from "./icons";
import { LanguageToggle } from "./language-toggle";

export function AuthShell({ title, subtitle, children, footer }: { title: string; subtitle?: string; children: React.ReactNode; footer?: React.ReactNode }) {
  const { t } = useT();
  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-b from-brand-50 via-slate-50 to-slate-50">
      <PageTitle title={title} />
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-4 py-4">
        <Link href="/" aria-label="BLECA AI"><Logo /></Link>
        <LanguageToggle />
      </header>
      <main id="main" className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-5 px-4 pb-12">
        <div className="text-center">
          <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
          <p className="mt-1 text-sm text-slate-600">{subtitle ?? t("tagline")}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">{children}</div>
        {footer && <p className="text-center text-sm text-slate-600">{footer}</p>}
      </main>
    </div>
  );
}
