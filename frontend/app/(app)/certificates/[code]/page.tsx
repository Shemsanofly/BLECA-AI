"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { api } from "@/lib/api";
import { useT } from "@/lib/i18n";
import type { Certificate } from "@/lib/types";
import { CertificateView } from "@/components/certificate-view";
import { Alert, Button, ErrorText, PageSkeleton } from "@/components/ui";

export default function CertificatePage() {
  const { t } = useT();
  const { code } = useParams<{ code: string }>();
  const [cert, setCert] = useState<Certificate | null>(null);
  const [err, setErr] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    api<Certificate>(`/certificates/verify/${encodeURIComponent(code)}`).then(setCert).catch((e) => setErr(e.message));
  }, [code]);

  if (!cert) return err ? <ErrorText msg={err} /> : <PageSkeleton rows={2} />;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <Link href="/dashboard" className="text-sm font-medium text-slate-600 hover:text-brand-700">← {t("home")}</Link>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={async () => {
            await navigator.clipboard.writeText(`${window.location.origin}/verify/${cert.code}`); setCopied(true);
          }}>{copied ? t("linkCopied") : t("copyLink")}</Button>
          <Button size="sm" onClick={() => window.print()}>{t("printCertificate")}</Button>
        </div>
      </div>
      {cert.status === "revoked" && <Alert tone="error">{t("certificateRevoked")}</Alert>}
      <CertificateView cert={cert} />
    </div>
  );
}
