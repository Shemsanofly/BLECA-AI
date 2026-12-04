"use client";
import { useT, type TranslationKey } from "@/lib/i18n";
import { useTheme, type Theme } from "@/lib/theme";
import { MonitorIcon, MoonIcon, SunIcon } from "./icons";

/** One-tap switch between light and dark, next to the language switch. */
export function ThemeToggle({ className = "" }: { className?: string }) {
  const { t } = useT();
  const { resolved, setTheme } = useTheme();
  const dark = resolved === "dark";
  return (
    <button type="button" aria-pressed={dark} aria-label={t("darkTheme")} title={t("darkTheme")}
      onClick={() => setTheme(dark ? "light" : "dark")}
      className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-700 transition-colors hover:bg-slate-900/5 hover:text-slate-900 ${className}`}>
      {dark ? <MoonIcon size={17} /> : <SunIcon size={18} />}
    </button>
  );
}

const OPTIONS: { value: Theme; label: TranslationKey; icon: typeof SunIcon }[] = [
  { value: "system", label: "themeSystem", icon: MonitorIcon },
  { value: "light", label: "themeLight", icon: SunIcon },
  { value: "dark", label: "themeDark", icon: MoonIcon },
];

/** The full choice, including following the device's setting (Account page). */
export function ThemePicker() {
  const { t } = useT();
  const { theme, setTheme } = useTheme();
  return (
    <fieldset>
      <legend className="sr-only">{t("appearance")}</legend>
      <div className="flex flex-wrap gap-2">
        {OPTIONS.map(({ value, label, icon: Icon }) => (
          <label key={value}
            className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 shadow-card transition-colors hover:border-slate-300 has-[:checked]:border-brand-600 has-[:checked]:bg-brand-50 has-[:checked]:text-brand-800 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-600 has-[:focus-visible]:ring-offset-2 has-[:focus-visible]:ring-offset-white">
            <input type="radio" name="theme" value={value} checked={theme === value} onChange={() => setTheme(value)} className="sr-only" />
            <Icon size={17} />{t(label)}
          </label>
        ))}
      </div>
      <p className="mt-2 text-xs text-slate-500">{t("appearanceHint")}</p>
    </fieldset>
  );
}
