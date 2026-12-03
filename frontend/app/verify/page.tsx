"use client";
import { useT } from "@/lib/i18n";
import { AuthShell } from "@/components/auth-shell";
import { VerifyForm } from "@/components/verify-form";

export default function VerifyPage() {
  const { t } = useT();
  return <AuthShell aside={false} title={t("verifyTitle")} subtitle={t("verifyIntro")}><VerifyForm /></AuthShell>;
}
