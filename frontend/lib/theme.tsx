"use client";
import { useCallback, useEffect, useSyncExternalStore } from "react";

/** "system" follows the device's light/dark setting. The choice is kept on this device only. */
export type Theme = "system" | "light" | "dark";
const KEY = "theme";
const DARK_QUERY = "(prefers-color-scheme: dark)";

/**
 * Runs in <head> before the page paints (see app/layout.tsx), so a dark page never flashes
 * light first. Kept tiny and dependency-free; applyTheme() below does the same after load.
 */
export const themeScript = `try{var t=localStorage.getItem("${KEY}"),d=t==="dark"||(t!=="light"&&matchMedia("${DARK_QUERY}").matches),e=document.documentElement;e.classList.toggle("dark",d);e.style.colorScheme=d?"dark":"light"}catch(e){}`;

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

function stored(): Theme {
  try {
    const t = localStorage.getItem(KEY);
    return t === "light" || t === "dark" ? t : "system";
  } catch { return "system"; }
}
const systemDark = () => window.matchMedia(DARK_QUERY).matches;
const resolve = (t: Theme): "light" | "dark" => (t === "system" ? (systemDark() ? "dark" : "light") : t);

function applyTheme() {
  const dark = resolve(stored()) === "dark";
  const root = document.documentElement;
  root.classList.toggle("dark", dark);
  root.style.colorScheme = dark ? "dark" : "light";
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const media = window.matchMedia(DARK_QUERY);
  const onChange = () => { applyTheme(); notify(); };
  media.addEventListener("change", onChange); // the device switched (e.g. at sunset) while following it
  window.addEventListener("storage", onChange); // changed in another tab
  return () => { listeners.delete(listener); media.removeEventListener("change", onChange); window.removeEventListener("storage", onChange); };
}

/** The saved choice and what is showing now. On the server both report light. */
export function useTheme() {
  const theme = useSyncExternalStore<Theme>(subscribe, stored, () => "system");
  const resolved = useSyncExternalStore<"light" | "dark">(subscribe, () => resolve(stored()), () => "light");
  const setTheme = useCallback((next: Theme) => {
    try {
      if (next === "system") localStorage.removeItem(KEY); else localStorage.setItem(KEY, next);
    } catch {}
    applyTheme();
    notify();
  }, []);
  // Re-apply after hydration in case the page was restored from a cache with another theme.
  useEffect(() => { applyTheme(); }, []);
  return { theme, resolved, setTheme };
}
