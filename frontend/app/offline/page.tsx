"use client";
import { useT } from "@/lib/i18n";
import { AuthShell } from "@/components/auth-shell";
import { Button } from "@/components/ui";

export default function OfflinePage() {
  const { t } = useT();
  return (
    <AuthShell aside={false} title={t("offlineTitle")} subtitle={t("offlineBody")}>
      <Button className="w-full" onClick={() => window.location.reload()}>{t("retry")}</Button>
    </AuthShell>
  );
}
