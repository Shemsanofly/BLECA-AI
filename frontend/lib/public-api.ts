import { API, TIMEOUT_MS, errorFrom, request } from "./http";

/** Fetch a public API endpoint without loading the Supabase client (keeps public pages light). */
export async function publicApi<T>(path: string): Promise<T> {
  const res = await request(`${API}${path}`, {}, TIMEOUT_MS);
  if (!res.ok) throw await errorFrom(res);
  return res.json() as Promise<T>;
}
