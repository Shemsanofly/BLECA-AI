"use client";
import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { publicApi } from "@/lib/public-api";
import { ApiError } from "@/lib/http";
import { useT } from "@/lib/i18n";
import type { Certificate } from "@/lib/types";
import { AuthShell } from "@/components/auth-shell";
import { CertificateView } from "@/components/certificate-view";
import { VerifyForm } from "@/components/verify-form";
import { Alert, Button, Spinner } from "@/components/ui";
import { PageTitle } from "@/lib/use-title";

/** Public page: anyone can check a certificate is genuine. */
export default function VerifyCodePage() {
  const { t } = useT();
  const { code } = useParams<{ code: string }>();
  const [cert, setCert] = useState<Certificate | null | undefined>(undefined);
  // Set when the check itself failed (e.g. no connection), which says nothing about the certificate.
  const [failed, setFailed] = useState("");

  const check = useCallback(() => {
    setCert(undefined); setFailed("");
    publicApi<Certificate>(`/certificates/verify/${encodeURIComponent(code)}`).then(setCert).catch((e) => {
      if (e instanceof ApiError && e.status === 404) setCert(null);
      else setFailed(e?.message || t("somethingWrong"));
    });
  }, [code, t]);
  useEffect(() => { check(); }, [code]); // eslint-disable-line react-hooks/exhaustive-deps

  if (cert) return (
    <div className="min-h-screen bg-slate-50 px-4 py-8">
      <PageTitle title={t("verifyTitle")} />
      <main id="main" className="mx-auto max-w-3xl space-y-4">
        <Alert tone={cert.status === "issued" ? "success" : "error"}>
          {cert.status === "issued" ? t("certificateValid") : t("certificateRevoked")}
        </Alert>
        <CertificateView cert={cert} />
      </main>
    </div>
  );
  return (
    <AuthShell aside={false} title={t("verifyTitle")} subtitle={t("verifyIntro")}>
      {failed
        ? <div className="space-y-4"><Alert tone="error">{failed}</Alert><Button onClick={check}>{t("retry")}</Button></div>
        : cert === undefined
        ? <div className="flex justify-center py-4 text-brand-600" role="status"><Spinner className="h-6 w-6" /></div>
        : <div className="space-y-4"><Alert tone="error">{t("certificateNotFound")}</Alert><VerifyForm initial={decodeURIComponent(code)} /></div>}
    </AuthShell>
  );
}
