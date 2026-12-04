import { translate } from "./i18n";

// Shared by the signed-in API client (api.ts) and public pages (public-api.ts), without Supabase.

export const API = `${process.env.NEXT_PUBLIC_API_URL}/api/v1`;
/** How long to wait for a reply. Long enough for a sleeping server to start and for AI calls (45 s on the server). */
export const TIMEOUT_MS = 60_000;
/** Reads are tried again after these pauses when the network drops or the server is briefly unavailable. */
const RETRY_DELAYS_MS = [1_000, 3_000];
const UNAVAILABLE = new Set([502, 503, 504]);

/** A failed API call. `status` is 0 when no reply arrived (offline, unreachable, timed out). */
export class ApiError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}

export async function errorFrom(res: Response): Promise<ApiError> {
  let msg = "";
  try {
    const j = await res.json();
    msg = typeof j.detail === "string" ? j.detail : j.detail ? JSON.stringify(j.detail) : "";
  } catch {}
  if (!msg) msg = UNAVAILABLE.has(res.status) ? translate("errorUnavailable") : res.statusText || translate("somethingWrong");
  return new ApiError(msg, res.status);
}

const isAbort = (e: unknown) => (e as { name?: string })?.name === "AbortError";
const networkError = () => new ApiError(translate(typeof navigator !== "undefined" && !navigator.onLine ? "errorOffline" : "errorNetwork"), 0);
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * fetch() with a time limit and clear messages. Reads (GET) are retried when the network
 * drops or the server answers 502/503/504, as a server that is starting up does; writes
 * are not, because the first try may already have been applied. Aborting `init.signal`
 * rejects with the usual AbortError.
 */
export async function request(url: string, init: RequestInit, timeoutMs: number | null): Promise<Response> {
  const method = (init.method || "GET").toUpperCase();
  const retries = method === "GET" || method === "HEAD" ? RETRY_DELAYS_MS : [];
  for (let attempt = 0; ; attempt++) {
    const controller = new AbortController();
    // Stays connected after the reply starts: aborting must also stop a body still being read (a streamed answer).
    init.signal?.addEventListener("abort", () => controller.abort(), { once: true });
    let timedOut = false;
    const timer = timeoutMs === null ? undefined : setTimeout(() => { timedOut = true; controller.abort(); }, timeoutMs);
    try {
      if (init.signal?.aborted) controller.abort();
      const res = await fetch(url, { ...init, signal: controller.signal });
      if (UNAVAILABLE.has(res.status) && attempt < retries.length) { await pause(retries[attempt]); continue; }
      return res;
    } catch (e) {
      if (timedOut) throw new ApiError(translate("errorTimeout"), 0);
      if (isAbort(e) || init.signal?.aborted) throw e;
      if (attempt < retries.length && navigator.onLine !== false) { await pause(retries[attempt]); continue; }
      throw networkError();
    } finally {
      clearTimeout(timer);
    }
  }
}
