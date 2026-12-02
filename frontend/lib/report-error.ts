/**
 * Send a frontend error to the backend, which forwards it to error reporting (if set up).
 * No monitoring script is loaded in the browser, keeping pages light on slow connections.
 * At most a few reports per page load, and never anything typed into the page.
 */
let sent = 0;
const seen = new Set<string>();

export function reportError(error: unknown, kind = "error") {
  if (typeof window === "undefined" || sent >= 5) return;
  const err = error instanceof Error ? error : new Error(String(error));
  const key = `${err.message}|${(err.stack || "").slice(0, 200)}`;
  if (seen.has(key)) return;
  seen.add(key); sent += 1;
  try {
    fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/client-errors`, {
      method: "POST", keepalive: true, headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind, message: err.message.slice(0, 1000),
        stack: (err.stack || "").slice(0, 8000) || null, path: window.location.pathname,
      }),
    }).catch(() => {});
  } catch { /* reporting must never break the page */ }
}
