/**
 * Security headers for every page. The Content-Security-Policy only lets the browser
 * load scripts from this site and talk to this site, the API and Supabase, so injected
 * content cannot load outside code or send data elsewhere.
 *
 * Scripts need 'unsafe-inline' because Next.js inlines small bootstrap scripts; removing
 * it would need per-request nonces, which turn off static page generation.
 */
import { fileURLToPath } from "node:url";

const origin = (url) => {
  try { return new URL(url).origin; } catch { return ""; }
};

const api = origin(process.env.NEXT_PUBLIC_API_URL || "");
const supabase = origin(process.env.NEXT_PUBLIC_SUPABASE_URL || "");
const dev = process.env.NODE_ENV !== "production";
const allHttps = [api, supabase].every((o) => o.startsWith("https://"));

const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:", // lesson images may come from any https host
  "font-src 'self' data:",
  `connect-src 'self' ${api} ${supabase}${dev ? " ws:" : ""}`.trim(),
  "worker-src 'self'",
  "manifest-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
  ...(allHttps ? ["upgrade-insecure-requests"] : []),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
];

/** @type {import("next").NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // The offline demo builds into its own folder, so it never replaces a real build.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  poweredByHeader: false,
  // The repository root has its own lockfile; this app is self-contained in frontend/.
  outputFileTracingRoot: fileURLToPath(new URL(".", import.meta.url)),
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
