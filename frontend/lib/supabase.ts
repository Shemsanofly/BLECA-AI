import { GoTrueClient } from "@supabase/auth-js";
// Not part of @supabase/ssr's public index, but it is what createBrowserClient itself uses:
// it keeps the session in the same cookies the proxy (proxy.ts, createServerClient) reads.
import { createStorageFromOptions } from "@supabase/ssr/dist/module/cookies";

/**
 * The browser only needs Supabase for sign-in, so this builds the auth client on its own
 * instead of the full client, whose database, storage and realtime code would add
 * about 40 kB (compressed) to every page. Settings match @supabase/ssr's createBrowserClient.
 */
type Supabase = { auth: GoTrueClient };

let client: Supabase | null = null;

/** Lazy singleton so nothing runs during server prerender. */
export function sb(): Supabase {
  if (!client) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
    const { storage } = createStorageFromOptions({ cookieEncoding: "base64url" }, false);
    client = {
      auth: new GoTrueClient({
        url: new URL("auth/v1", url.endsWith("/") ? url : `${url}/`).href,
        headers: { Authorization: `Bearer ${key}`, apikey: key },
        storageKey: `sb-${new URL(url).hostname.split(".")[0]}-auth-token`,
        storage,
        flowType: "pkce",
        autoRefreshToken: true,
        detectSessionInUrl: true,
        persistSession: true,
      }),
    };
  }
  return client;
}
