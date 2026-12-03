"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { publicApi } from "@/lib/public-api";
import { useT } from "@/lib/i18n";
import type { Certificate } from "@/lib/types";
import { AuthShell } from "@/components/auth-shell";
import { CertificateView } from "@/components/certificate-view";
import { VerifyForm } from "@/components/verify-form";
import { Alert, Spinner } from "@/components/ui";
import { PageTitle } from "@/lib/use-title";

/** Public page: anyone can check a certificate is genuine. */
export default function VerifyCodePage() {
  const { t } = useT();
  const { code } = useParams<{ code: string }>();
  const [cert, setCert] = useState<Certificate | null | undefined>(undefined);

  useEffect(() => {
    setCert(undefined);
    publicApi<Certificate>(`/certificates/verify/${encodeURIComponent(code)}`).then(setCert).catch(() => setCert(null));
  }, [code]);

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
      {cert === undefined
        ? <div className="flex justify-center py-4 text-brand-600" role="status"><Spinner className="h-6 w-6" /></div>
        : <div className="space-y-4"><Alert tone="error">{t("certificateNotFound")}</Alert><VerifyForm initial={decodeURIComponent(code)} /></div>}
    </AuthShell>
  );
}
