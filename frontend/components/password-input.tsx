"use client";
import { useState } from "react";
import { useT } from "@/lib/i18n";
import { EyeIcon, EyeOffIcon } from "./icons";
import { Input } from "./ui";

/** 0–4, from length and variety. A nudge, not a rule: the server only requires 8 characters. */
export function passwordStrength(pw: string): number {
  if (!pw) return 0;
  let score = pw.length >= 8 ? 1 : 0;
  if (pw.length >= 12) score++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score++;
  if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)) score++;
  else if (/\d|[^A-Za-z0-9]/.test(pw) && pw.length >= 8) score += 0.5;
  return Math.min(4, Math.floor(score));
}

type Props = Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> & { showStrength?: boolean };

export function PasswordInput({ showStrength = false, ...p }: Props) {
  const { t } = useT();
  const [show, setShow] = useState(false);
  const value = typeof p.value === "string" ? p.value : "";
  const score = passwordStrength(value);
  const strengthId = p.id ? `${p.id}-strength` : undefined;
  const labels = [t("pwTooShort"), t("pwWeak"), t("pwFair"), t("pwGood"), t("pwStrong")];
  const colours = ["bg-red-500", "bg-red-500", "bg-sun-500", "bg-brand-500", "bg-brand-700"];
  const describedBy = [p["aria-describedby"], showStrength && value ? strengthId : null].filter(Boolean).join(" ") || undefined;
  return (
    <div>
      <div className="relative">
        <Input {...p} aria-describedby={describedBy} type={show ? "text" : "password"} className="pr-12" />
        <button type="button" onClick={() => setShow((s) => !s)} aria-pressed={show}
          aria-label={show ? t("hidePassword") : t("showPassword")} title={show ? t("hidePassword") : t("showPassword")}
          className="absolute inset-y-0 right-1 my-1 flex w-10 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800">
          {show ? <EyeOffIcon size={18} /> : <EyeIcon size={18} />}
        </button>
      </div>
      {showStrength && value && (
        <div className="mt-2 flex items-center gap-3">
          <div className="flex flex-1 gap-1" aria-hidden="true">
            {[1, 2, 3, 4].map((i) => (
              <span key={i} className={`h-1 flex-1 rounded-full transition-colors duration-300 ${i <= Math.max(score, 1) ? colours[score] : "bg-slate-200"}`} />
            ))}
          </div>
          <p id={strengthId} className="min-w-[4.5rem] text-right text-xs font-medium text-slate-600" aria-live="polite">
            <span className="sr-only">{t("pwStrength")}: </span>{labels[value.length < 8 ? 0 : score]}
          </p>
        </div>
      )}
    </div>
  );
}
