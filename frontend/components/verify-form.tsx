"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/lib/i18n";
import { Button, Field, Input } from "./ui";

export function VerifyForm({ initial = "" }: { initial?: string }) {
  const { t } = useT();
  const router = useRouter();
  const [code, setCode] = useState(initial);
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); router.push(`/verify/${encodeURIComponent(code.replace(/\s+/g, "").toUpperCase())}`); }}>
      <Field label={t("certificateCode")}>
        <Input required autoComplete="off" spellCheck={false} placeholder="BLECA-XXXX-XXXX-XXXX-XXXX" className="font-mono uppercase"
          value={code} onChange={(e) => setCode(e.target.value)} />
      </Field>
      <Button className="w-full">{t("verify")}</Button>
    </form>
  );
}
