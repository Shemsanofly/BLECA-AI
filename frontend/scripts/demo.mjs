// Offline competition demo: the whole app on one laptop, no network or cloud services.
//
//   npm run demo                 build (first time) and start on http://localhost:3000
//   npm run demo -- --rebuild    force a fresh build
//   DEMO_PORT=4000 npm run demo  use another port
//
// The app talks to e2e/mock-server.mjs, which stands in for Supabase Auth and the BLECA API
// with sample data and pre-written AI replies. Every page shows a banner saying so. The demo
// builds into .next-demo, so it never replaces a real build in .next.
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const MOCK_PORT = Number(process.env.MOCK_PORT || 54321);
const PORT = Number(process.env.DEMO_PORT || 3000);
const DIST = ".next-demo";
const mock = `http://localhost:${MOCK_PORT}`;
const env = {
  ...process.env,
  NEXT_PUBLIC_DEMO_MODE: "1",
  NEXT_PUBLIC_SUPABASE_URL: mock,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "demo-anon-key",
  NEXT_PUBLIC_API_URL: mock,
  NEXT_DIST_DIR: DIST,
  NEXT_TELEMETRY_DISABLED: "1",
  MOCK_PORT: String(MOCK_PORT),
};
const npx = process.platform === "win32" ? "npx.cmd" : "npx";

if (process.argv.includes("--rebuild") || !fs.existsSync(path.join(root, DIST, "BUILD_ID"))) {
  console.log("Building the offline demo (first run only, about a minute)…");
  // Building into another folder makes Next.js rewrite these two files; put them back after.
  const kept = ["tsconfig.json", "next-env.d.ts"].map((f) => [f, fs.readFileSync(path.join(root, f))]);
  const build = spawnSync(npx, ["next", "build"], { cwd: root, env, stdio: "inherit", shell: process.platform === "win32" });
  for (const [f, content] of kept) fs.writeFileSync(path.join(root, f), content);
  if (build.status !== 0) process.exit(build.status ?? 1);
}

const children = [
  spawn(process.execPath, ["e2e/mock-server.mjs"], { cwd: root, env, stdio: "inherit" }),
  spawn(npx, ["next", "start", "-p", String(PORT)], { cwd: root, env, stdio: "inherit", shell: process.platform === "win32" }),
];
const stop = () => { for (const c of children) c.kill(); process.exit(0); };
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
for (const c of children) c.on("exit", (code) => { if (code) { console.error("A demo process stopped unexpectedly."); stop(); } });

setTimeout(() => {
  console.log(`\nBLECA AI offline demo: http://localhost:${PORT}`);
  console.log("Log in with one of the sample accounts on the login page. Use \"Reset demo\" in the banner to start over.");
  console.log("Press Ctrl+C to stop.\n");
}, 2500);
