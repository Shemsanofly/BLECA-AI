"use client";
import { useState } from "react";
import { useT } from "@/lib/i18n";
import { Input } from "./ui";

export function PasswordInput(p: Omit<React.InputHTMLAttributes<HTMLInputElement>, "type">) {
  const { t } = useT();
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Input {...p} type={show ? "text" : "password"} className="pr-20" />
      <button type="button" onClick={() => setShow((s) => !s)} aria-pressed={show}
        aria-label={show ? t("hidePassword") : t("showPassword")}
        className="absolute inset-y-0 right-1 my-1 rounded-lg px-3 text-xs font-medium text-slate-600 hover:bg-slate-100">
        {show ? t("hidePassword").split(" ")[0] : t("showPassword").split(" ")[0]}
      </button>
    </div>
  );
}
