// Fails the build when a page's first-load JavaScript grows past its budget.
// Run after `next build`: node scripts/check-bundle-size.mjs
//
// Sizes are gzipped, like what a phone downloads, and count every script the page
// needs before it can be used: Next.js and React, the root and section layouts, and
// the page itself. Code loaded later (e.g. the Markdown editor, or Swahili strings
// when someone picks Swahili) is not counted.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import zlib from "node:zlib";

// kB, gzipped. Raise a budget only on purpose, after checking the page needs the extra code.
// Next.js 16 ships about 30 kB more framework code to every page than Next.js 15 did
// (mostly a larger React DOM), so each budget went up by that much with the upgrade.
const BUDGETS = [
  // Public pages are many visitors' first impression; keep them light.
  { match: /^\/(verify(\/.*)?|privacy|offline)?$/, kb: 168 },
  // Sign-in pages carry the Supabase auth client.
  { match: /^\/(login|signup|forgot-password|reset-password)$/, kb: 190 },
  // The course editor is the largest page (Markdown editing, quiz authoring, autosave).
  { match: /^\/admin\/courses$/, kb: 210 },
  // Every other signed-in page.
  { match: /./, kb: 200 },
];

const dir = path.join(process.cwd(), ".next");
const appDir = path.join(dir, "server", "app");
if (!fs.existsSync(appDir)) { console.error("No build found. Run `next build` first."); process.exit(1); }

// Scripts every page loads: the Next.js and React runtime.
const shared = JSON.parse(fs.readFileSync(path.join(dir, "build-manifest.json"), "utf8")).rootMainFiles;
const cache = new Map();
const gz = (file) => {
  if (!cache.has(file)) cache.set(file, zlib.gzipSync(fs.readFileSync(path.join(dir, file)), { level: 9 }).length);
  return cache.get(file);
};

// Next.js writes one of these per page, listing the scripts each layout and page needs.
const manifests = (folder) => fs.readdirSync(folder, { withFileTypes: true }).flatMap((entry) =>
  entry.isDirectory() ? manifests(path.join(folder, entry.name))
    : entry.name === "page_client-reference-manifest.js" ? [path.join(folder, entry.name)] : []);

const rows = [];
for (const file of manifests(appDir)) {
  // The file assigns to globalThis.__RSC_MANIFEST[page]; run it in a sandbox to read that.
  const sandbox = { globalThis: {} };
  vm.runInNewContext(fs.readFileSync(file, "utf8"), sandbox);
  for (const [key, manifest] of Object.entries(sandbox.globalThis.__RSC_MANIFEST || {})) {
    const route = key.slice(0, -"/page".length).replace(/\/\([^)]+\)/g, "") || "/";
    if (route === "/_not-found" || route === "/_global-error") continue;
    if (!manifest.entryJSFiles) {
      console.error("This build does not list scripts per page. Build with `next build` (Turbopack, the default), not --webpack.");
      process.exit(1);
    }
    // The page plus every layout above it; error and not-found screens load only when needed.
    const entries = Object.entries(manifest.entryJSFiles).filter(([name]) => /\/(page|layout)$/.test(name));
    const files = new Set([...shared, ...entries.flatMap(([, list]) => list)].filter((f) => f.endsWith(".js")));
    const kb = [...files].reduce((sum, f) => sum + gz(f), 0) / 1024;
    const budget = BUDGETS.find((b) => b.match.test(route)).kb;
    rows.push({ route, kb, budget });
  }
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
