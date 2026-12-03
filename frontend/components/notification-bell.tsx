"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { api, post, put } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { notificationText } from "@/lib/notifications";
import type { NotificationList } from "@/lib/types";
import { BellIcon } from "./icons";

const POLL_MS = 120_000;

/** Header bell: unread count, a panel of recent notifications, and the email preference. */
export function NotificationBell() {
  const { t, lang } = useT();
  const path = usePathname();
  const [data, setData] = useState<NotificationList | null>(null);
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  const load = useCallback(() => api<NotificationList>("/notifications").then(setData).catch(() => {}), []);
  // Refresh on navigation and every couple of minutes while the tab is visible.
  useEffect(() => { load(); }, [load, path]);
  useEffect(() => {
    const id = setInterval(() => { if (document.visibilityState === "visible") load(); }, POLL_MS);
    return () => clearInterval(id);
  }, [load]);

  // Opening the panel marks everything read; items stay highlighted until it closes.
  async function toggle() {
    const next = !open;
    setOpen(next);
    if (next && data && data.unread > 0) {
      setData({ ...data, unread: 0 });
      post("/notifications/read", { ids: null }).catch(() => {});
    }
    if (!next) load();
  }
  useEffect(() => {
    if (!open) return;
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); button.current?.focus(); } };
    const onClick = (e: MouseEvent) => {
      if (!panel.current?.contains(e.target as Node) && !button.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => { window.removeEventListener("keydown", onKey); document.removeEventListener("mousedown", onClick); };
  }, [open]);
  useEffect(() => { setOpen(false); }, [path]);

  async function setEmail(enabled: boolean) {
    if (!data) return;
    setData({ ...data, email_notifications: enabled });
    await put("/notifications/preferences", { email_notifications: enabled }).catch(() => load());
  }

  const unread = data?.unread || 0;
  return (
    <div className="relative">
      <button ref={button} type="button" onClick={toggle} aria-expanded={open} aria-controls="notifications-panel"
        className="relative flex h-10 w-10 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-900/5 hover:text-slate-900">
        <BellIcon size={20} />
        <span className="sr-only">{t("notifications")}{unread > 0 ? `, ${t("unreadCount").replace("{count}", String(unread))}` : ""}</span>
        {unread > 0 && (
          <span aria-hidden="true" className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>
      {open && (
        <div ref={panel} id="notifications-panel" role="region" aria-label={t("notifications")} tabIndex={-1}
          className="fixed inset-x-3 top-16 z-50 max-h-[70vh] animate-scale-in overflow-hidden rounded-xl border border-slate-200 bg-white shadow-pop outline-none sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-96 sm:origin-top-right">
          <div className="border-b border-slate-100 px-4 py-3 font-semibold">{t("notifications")}</div>
          <ul className="max-h-[50vh] divide-y divide-slate-100 overflow-y-auto">
            {!data || data.items.length === 0 ? (
              <li className="px-4 py-6 text-center text-sm text-slate-600">{t("noNotifications")}</li>
            ) : data.items.map((n) => {
              const body = (
                <>
                  <span className="block text-sm text-slate-800">{notificationText(n, t, lang)}</span>
                  <span className="mt-0.5 block text-xs text-slate-500">{formatDate(n.created_at, lang, true)}</span>
                </>
              );
              const cls = `flex gap-2 px-4 py-3 ${n.read_at ? "" : "bg-brand-50"}`;
              return (
                <li key={n.id}>
                  {n.link ? <Link href={n.link} className={`${cls} hover:bg-slate-50`}>{!n.read_at && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand-700" aria-hidden="true" />}<span>{body}</span></Link>
                    : <div className={cls}>{body}</div>}
                </li>
              );
            })}
          </ul>
          <div className="border-t border-slate-100 px-4 py-3 text-sm">
            {data?.email_enabled ? (
              <label className="flex items-center gap-2">
                <input type="checkbox" className="h-4 w-4" checked={data.email_notifications} onChange={(e) => setEmail(e.target.checked)} />
                {t("emailMe")}
              </label>
            ) : <p className="text-xs text-slate-500">{t("emailUnavailable")}</p>}
          </div>
        </div>
      )}
    </div>
  );
}
