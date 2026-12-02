"use client";
import { useT } from "@/lib/i18n";
import { GlobeIcon } from "./icons";

export function LanguageToggle({ className = "" }: { className?: string }) {
  const { t, lang, setLang } = useT();
  const target = lang === "en" ? "sw" : "en";
  return (
    <button type="button" onClick={() => setLang(target)}
      className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 ${className}`}>
      <GlobeIcon size={16} />
      {/* The visible word is part of the name (voice control), and is marked with its own language for screen readers. */}
      <span className="sr-only">{t("switchLanguage")}: </span>
      <span lang={target}>{target === "sw" ? "Kiswahili" : "English"}</span>
    </button>
  );
}
