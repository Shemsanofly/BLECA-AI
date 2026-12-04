// Fails the build when a page's first-load JavaScript grows past its budget.
// Run after `next build`: node scripts/check-bundle-size.mjs
//
// Sizes are gzipped, like what a phone downloads, and count every script the page
// needs before it can be used: Next.js and React, the root and section layouts, and
// the page itself. Code loaded later (e.g. the Markdown editor, or Swahili strings
// when someone picks Swahili) is not counted.
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

// kB, gzipped. Raise a budget only on purpose, after checking the page needs the extra code.
const BUDGETS = [
  // Public pages are many visitors' first impression; keep them light.
  { match: /^\/(verify(\/.*)?|privacy|offline)?$/, kb: 135 },
  // Sign-in pages carry the Supabase auth client.
  { match: /^\/(login|signup|forgot-password|reset-password)$/, kb: 160 },
  // The course editor is the largest page (Markdown editing, quiz authoring, autosave).
  { match: /^\/admin\/courses$/, kb: 180 },
  // Every other signed-in page.
  { match: /./, kb: 170 },
];

const dir = path.join(process.cwd(), ".next");
const manifest = JSON.parse(fs.readFileSync(path.join(dir, "app-build-manifest.json"), "utf8")).pages;
const cache = new Map();
const gz = (file) => {
  if (!cache.has(file)) cache.set(file, zlib.gzipSync(fs.readFileSync(path.join(dir, file)), { level: 9 }).length);
  return cache.get(file);
};

const rows = [];
for (const key of Object.keys(manifest)) {
  if (!key.endsWith("/page")) continue;
  const route = key.slice(0, -"/page".length).replace(/\/\([^)]+\)/g, "") || "/";
  if (route === "/_not-found") continue;
  // The page plus every layout above it: "/layout", "/(app)/layout", ...
  const parts = key.split("/").slice(1, -1);
  const keys = [key, "/layout", ...parts.map((_, i) => `/${parts.slice(0, i + 1).join("/")}/layout`)];
  const files = new Set(keys.flatMap((k) => manifest[k] || []).filter((f) => f.endsWith(".js")));
  const kb = [...files].reduce((sum, f) => sum + gz(f), 0) / 1024;
  const budget = BUDGETS.find((b) => b.match.test(route)).kb;
  rows.push({ route, kb, budget });
}

rows.sort((a, b) => a.route.localeCompare(b.route));
const width = Math.max(...rows.map((r) => r.route.length));
let failed = 0;
for (const r of rows) {
  const over = r.kb > r.budget;
  if (over) failed++;
  console.log(`${over ? "✗" : "✓"} ${r.route.padEnd(width)}  ${r.kb.toFixed(1).padStart(6)} kB  / ${r.budget} kB`);
}
if (rows.length === 0) { console.error("No pages found. Run `next build` first."); process.exit(1); }
if (failed) {
  console.error(`\n${failed} page(s) are over their JavaScript budget. See scripts/check-bundle-size.mjs.`);
  process.exit(1);
}
console.log(`\nAll ${rows.length} pages are within their JavaScript budgets.`);
