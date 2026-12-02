/** Locale-aware date formatting shared by pages. */
export function formatDate(value: string | null | undefined, lang: "en" | "sw", withTime = false): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(lang === "sw" ? "sw" : "en", {
    day: "numeric", month: "long", year: "numeric", ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  }).format(date);
}
