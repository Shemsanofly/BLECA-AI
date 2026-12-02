import type { TranslationKey } from "./i18n";
import type { AppNotification } from "./types";
import { formatDate } from "./format";

/** Word a notification in the reader's current language. */
export function notificationText(n: AppNotification, t: (k: TranslationKey) => string, lang: "en" | "sw"): string {
  const key = `notif_${n.kind}` as TranslationKey;
  const params: Record<string, string> = Object.fromEntries(Object.entries(n.params).map(([k, v]) => [k, v === null ? "" : String(v)]));
  if (n.kind === "session_scheduled" && n.params.scheduled_at) params.when = formatDate(String(n.params.scheduled_at), lang, true);
  return t(key).replace(/\{(\w+)\}/g, (_, name: string) => params[name] ?? "");
}
