"use client";
import { useT } from "@/lib/i18n";
import { GlobeIcon } from "./icons";

export function LanguageToggle({ className = "" }: { className?: string }) {
  const { t, lang, setLang } = useT();
  return (
    <button type="button" onClick={() => setLang(lang === "en" ? "sw" : "en")} aria-label={t("switchLanguage")}
      className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 ${className}`}>
      <GlobeIcon size={16} />
      {lang === "en" ? "Kiswahili" : "English"}
    </button>
  );
}
