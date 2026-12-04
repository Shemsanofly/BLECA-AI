import { sb } from "./supabase";
import { API, ApiError, TIMEOUT_MS, errorFrom, request } from "./http";

export { ApiError };

async function authHeaders(): Promise<Record<string, string>> {
  const { data } = await sb().auth.getSession();
  const token = data.session?.access_token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const upload = init.body instanceof FormData;
  const res = await request(`${API}${path}`, {
    ...init,
    headers: {
      ...(upload ? {} : { "Content-Type": "application/json" }),
      ...(await authHeaders()),
      ...(init.headers || {}),
    },
  }, upload ? null : TIMEOUT_MS); // a large PDF on a slow connection can take longer than any limit
  if (!res.ok) throw await errorFrom(res);
  // 204 No Content (e.g. deletes) has no body to parse.
  if (res.status === 204 || res.headers.get("content-length") === "0") return undefined as T;
  return res.json() as Promise<T>;
}

export const post = <T,>(path: string, body?: unknown) =>
  api<T>(path, { method: "POST", body: body === undefined ? undefined : JSON.stringify(body) });
export const put = <T,>(path: string, body: unknown) =>
  api<T>(path, { method: "PUT", body: JSON.stringify(body) });
export const patch = <T,>(path: string, body: unknown) =>
  api<T>(path, { method: "PATCH", body: JSON.stringify(body) });

/** The server has no streaming version of this endpoint (e.g. an older backend). */
export class StreamUnavailableError extends Error {}

/**
 * POST JSON and read a server-sent-event reply, calling `onEvent(name, data)` for each
 * event as it arrives. Resolves when the stream ends. If `onEvent` throws, reading stops
 * and the error is passed on. Errors before streaming starts are thrown like `api()`.
 * Aborting `signal` stops reading and closes the connection, which stops the server too.
 */
export async function postStream(path: string, body: unknown, onEvent: (event: string, data: any) => void, signal?: AbortSignal): Promise<void> {
  // No time limit: the answer arrives bit by bit, and the learner can stop it.
  const res = await request(`${API}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "text/event-stream", ...(await authHeaders()) },
    body: JSON.stringify(body),
    signal,
  }, null);
  if (res.status === 404 || res.status === 405) throw new StreamUnavailableError(res.statusText);
  if (!res.ok) throw await errorFrom(res);
  if (!res.body || !(res.headers.get("content-type") || "").includes("text/event-stream")) throw new StreamUnavailableError("Not a stream");
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += value.replace(/\r\n/g, "\n");
      let end: number;
      while ((end = buffer.indexOf("\n\n")) >= 0) {
        const block = buffer.slice(0, end);
        buffer = buffer.slice(end + 2);
        let event = "message";
        const dataLines: string[] = [];
        for (const line of block.split("\n")) {
          if (line.startsWith("event:")) event = line.slice(6).trim();
          else if (line.startsWith("data:")) dataLines.push(line.slice(5).replace(/^ /, ""));
        }
        if (dataLines.length) onEvent(event, JSON.parse(dataLines.join("\n")));
      }
    }
  } finally {
    reader.cancel().catch(() => {});
  }
}

/** Download a signed-in file (e.g. the data export) and save it with the server's file name. */
export async function downloadFile(path: string, fallbackName: string): Promise<void> {
  const res = await request(`${API}${path}`, { headers: await authHeaders() }, TIMEOUT_MS);
  if (!res.ok) throw await errorFrom(res);
  const name = /filename="([^"]+)"/.exec(res.headers.get("content-disposition") || "")?.[1] || fallbackName;
  const url = URL.createObjectURL(await res.blob());
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
