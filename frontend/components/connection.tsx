"use client";
import { useEffect, useState } from "react";
import { useT } from "@/lib/i18n";
import { reportError } from "@/lib/report-error";

/** Skip link, service worker registration (production only), and a banner while offline. */
export function Connection() {
  const { t } = useT();
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    const onError = (e: ErrorEvent) => reportError(e.error || e.message, "uncaught");
    const onRejection = (e: PromiseRejectionEvent) => reportError(e.reason, "unhandled-rejection");
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    const update = () => setOffline(!navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update); window.removeEventListener("offline", update);
      window.removeEventListener("error", onError); window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);
  return (
    <>
      <a href="#main" className="sr-only z-[60] rounded-lg bg-white px-4 py-2 text-sm font-semibold text-brand-800 shadow focus:not-sr-only focus:fixed focus:left-4 focus:top-4">
        {t("skipToContent")}
      </a>
      {offline && <div role="status" className="sticky top-0 z-50 bg-amber-100 px-4 py-2 text-center text-sm font-medium text-amber-900 print:hidden">
      {t("offlineBanner")}
    </div>}
    </>
  );
}
