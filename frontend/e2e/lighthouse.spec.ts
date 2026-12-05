import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { chromium, expect, test, type BrowserContext, type Page } from "@playwright/test";

/**
 * Lighthouse performance budgets for the pages most people see, measured as a mid-range
 * phone on a slow 4G connection (Lighthouse's default mobile settings, simulated so the
 * numbers don't depend on how busy the CI machine is). Run with `npm run test:perf`.
 *
 * Lighthouse drives its own tab over the DevTools protocol, so this launches Chromium
 * with a debugging port and signs in first; Lighthouse is told to keep the cookies.
 *
 * Nothing else may be running in the browser while Lighthouse measures, or that work is
 * counted against the page (as blocking time). So the offline service worker is installed
 * before the first measurement, and signing in waits for the dashboard to finish loading
 * and the tab to close before Lighthouse starts.
 */
const PORT = 9333;
const BASE = "http://localhost:3100";

// Each page must load quickly and stay put while it does.
const BUDGET = {
  score: 0.9, // Lighthouse performance score, 0-1
  lcpMs: 2500, // largest contentful paint
  tbtMs: 300, // total blocking time; varies with how busy the machine is, so this leaves room
  cls: 0.1, // cumulative layout shift
};

const PAGES: { name: string; path: string; signedIn: boolean }[] = [
  { name: "landing page", path: "/", signedIn: false },
  { name: "log in", path: "/login", signedIn: false },
  { name: "certificate check", path: "/verify/BLECA-ABCD-EFGH-JKLM-NPQR", signedIn: false },
  { name: "dashboard", path: "/dashboard", signedIn: true },
  { name: "course lesson", path: "/courses/c1", signedIn: true },
  { name: "AI tutor", path: "/tutor", signedIn: true },
];

test.setTimeout(120_000);

let context: BrowserContext;
let profile: string;
let signedIn = false;

/** Wait until the page has nothing left to do: no requests, service worker installed, main thread idle. */
async function settle(page: Page) {
  await page.waitForLoadState("networkidle");
  await page.evaluate(async () => {
    const installed = "serviceWorker" in navigator ? navigator.serviceWorker.ready : Promise.resolve();
    await Promise.race([installed, new Promise((r) => setTimeout(r, 15_000))]); // ready waits for the precache
    await new Promise((r) => requestIdleCallback(r, { timeout: 5_000 }));
  });
}

/** Close a helper tab and give the browser a moment to wind it down. */
async function closeQuietly(page: Page) {
  await page.close();
  await new Promise((r) => setTimeout(r, 500));
}

test.beforeAll(async ({ request }) => {
  await request.post("http://localhost:54321/__reset");
  profile = fs.mkdtempSync(path.join(os.tmpdir(), "bleca-lighthouse-"));
  context = await chromium.launchPersistentContext(profile, { args: [`--remote-debugging-port=${PORT}`] });
  // Install the service worker (it downloads the offline page and its scripts) before any measurement.
  const page = await context.newPage();
  await page.goto(`${BASE}/offline`);
  await settle(page);
  await closeQuietly(page);
  signedIn = false;
});

/** Sign in once, after the public pages (signed-in visitors are redirected away from them). */
async function signIn() {
  if (signedIn) return;
  const page = await context.newPage();
  await page.goto(`${BASE}/login`);
  await page.getByLabel("Email").fill("learner@example.org");
  await page.getByLabel("Password", { exact: true }).fill("password123");
  await page.getByRole("button", { name: "Log in" }).click();
  await page.waitForURL(/\/dashboard$/);
  await expect(page.getByRole("heading", { name: /Amina/ })).toBeVisible();
  await settle(page);
  await closeQuietly(page);
  signedIn = true;
}

test.afterAll(async () => {
  await context?.close();
  fs.rmSync(profile, { recursive: true, force: true });
});

for (const target of PAGES) {
  test(`${target.name} meets its performance budget`, async ({}, testInfo) => {
    if (target.signedIn) await signIn();
    const { default: lighthouse } = await import("lighthouse");
    const result = await lighthouse(`${BASE}${target.path}`, {
      port: PORT,
      output: "html",
      logLevel: "error",
      onlyCategories: ["performance"],
      disableStorageReset: true, // keep the sign-in cookie
    });
    const lhr = result!.lhr;
    const metric = (id: string) => lhr.audits[id].numericValue ?? 0;
    const measured = {
      score: lhr.categories.performance.score ?? 0,
      lcpMs: Math.round(metric("largest-contentful-paint")),
      tbtMs: Math.round(metric("total-blocking-time")),
      cls: Number(metric("cumulative-layout-shift").toFixed(3)),
    };
    console.log(`${target.name}: ${JSON.stringify(measured)}`);
    // Lighthouse's own report, with what slowed the page down, is attached to the test report.
    await testInfo.attach("lighthouse-report.html", { body: String(result!.report), contentType: "text/html" });
    expect(lhr.runtimeError, "Lighthouse could not load the page").toBeUndefined();
    expect(lhr.finalDisplayedUrl, "the page redirected (signed out?)").toBe(`${BASE}${target.path}`);
    expect.soft(measured.score, "performance score").toBeGreaterThanOrEqual(BUDGET.score);
    expect.soft(measured.lcpMs, "largest contentful paint (ms)").toBeLessThanOrEqual(BUDGET.lcpMs);
    expect.soft(measured.tbtMs, "total blocking time (ms)").toBeLessThanOrEqual(BUDGET.tbtMs);
    expect.soft(measured.cls, "cumulative layout shift").toBeLessThanOrEqual(BUDGET.cls);
  });
}
