"use client";
import { useEffect, useRef, useState } from "react";
import { DEMO } from "@/lib/demo";
import { useT } from "@/lib/i18n";
import { InfoIcon } from "@/components/icons";

const COPY = {
  en: { text: "Offline demo: sample data and pre-written AI replies. Nothing is sent to real services.", reset: "Reset demo", resetting: "Resetting…" },
  sw: { text: "Onyesho nje ya mtandao: data ya mfano na majibu ya AI yaliyoandikwa tayari. Hakuna kinachotumwa kwa huduma halisi.", reset: "Anza upya onyesho", resetting: "Inaanza upya…" },
} as const;

/** A thin bar on every page of a demo build, so sample data is never mistaken for real data. */
export function DemoBanner() {
  const { lang } = useT();
  const [busy, setBusy] = useState(false);
  const bar = useRef<HTMLDivElement>(null);
  // Publish the bar's height so the page, the sidebar and sticky headers sit below it.
  useEffect(() => {
    const el = bar.current;
    if (!el) return;
    const root = document.documentElement;
    const update = () => root.style.setProperty("--demo-banner", `${el.offsetHeight}px`);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => { ro.disconnect(); root.style.removeProperty("--demo-banner"); };
  }, []);
  if (!DEMO) return null;
  const c = COPY[lang];
  async function reset() {
    setBusy(true);
    // The mock server restores its sample data; reload so every page shows it.
    await fetch(`${process.env.NEXT_PUBLIC_API_URL}/__reset`, { method: "POST" }).catch(() => {});
    window.location.reload();
  }
  return (
    <div ref={bar} role="note" className="light-scope fixed inset-x-0 top-0 z-[60] flex items-center justify-center gap-3 bg-sun-400 px-4 py-1.5 text-[13px] font-medium text-night">
      <InfoIcon size={15} className="hidden shrink-0 sm:block" />
      <span className="min-w-0">{c.text}</span>
      <button type="button" onClick={reset} disabled={busy}
        className="shrink-0 rounded-md border border-night/25 px-2 py-0.5 font-semibold hover:bg-night/10 disabled:opacity-60">
        {busy ? c.resetting : c.reset}
      </button>
    </div>
  );
}
