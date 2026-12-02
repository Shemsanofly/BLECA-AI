"use client";
import { useEffect } from "react";
import { useT } from "@/lib/i18n";
import { reportError } from "@/lib/report-error";
import { AlertIcon } from "@/components/icons";
import { Button, ButtonLink } from "@/components/ui";
import { PageTitle } from "@/lib/use-title";

/** Shown instead of a blank page when part of the app crashes. */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const { t } = useT();
  useEffect(() => { reportError(error, "page-crash"); }, [error]);
  return (
    <main id="main" className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center gap-3 p-6 text-center">
      <PageTitle title={t("errorTitle")} />
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-700"><AlertIcon size={26} /></span>
      <h1 className="text-xl font-bold">{t("errorTitle")}</h1>
      <p className="text-sm text-slate-600">{t("errorBody")}</p>
      <div className="flex flex-wrap justify-center gap-2 pt-2">
        <Button onClick={reset}>{t("retry")}</Button>
        <ButtonLink href="/dashboard" variant="outline">{t("goHome")}</ButtonLink>
      </div>
    </main>
  );
}
