import { expect, logIn, test } from "./helpers";

const API = "http://localhost:54321/api/v1";

test("pages load when the server is briefly unavailable", async ({ page }) => {
  let failures = 0;
  // The first two attempts fail as a restarting server's would: one 503, then a dropped connection.
  await page.route(`${API}/me`, async (route) => {
    if (route.request().method() !== "GET" || failures >= 2) return route.continue();
    failures += 1;
    return failures === 1 ? route.fulfill({ status: 503, body: "" }) : route.abort("connectionreset");
  });
  await logIn(page, "learner");
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole("heading", { name: /Amina/ })).toBeVisible();
  expect(failures).toBe(2);
});

test("a slow first load explains the server may be waking up", async ({ page }) => {
  await logIn(page, "learner");
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.route(`${API}/me`, async (route) => {
    await new Promise((r) => setTimeout(r, 6500));
    await route.continue().catch(() => {});
  });
  await page.reload();
  await expect(page.getByText(/If the server was asleep it can take up to a minute/)).toBeVisible({ timeout: 6000 });
  await expect(page.getByRole("heading", { name: /Amina/ })).toBeVisible({ timeout: 10_000 });
  await expect(page.getByText(/If the server was asleep/)).toBeHidden();
});

test("when the server can't be reached, the app says so and can try again", async ({ page }) => {
  await logIn(page, "learner");
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.route(`${API}/me`, (route) => route.abort("connectionrefused"));
  await page.reload();
  await expect(page.getByText("Couldn't reach the server. Check your connection and try again.")).toBeVisible({ timeout: 10_000 });
  await page.unroute(`${API}/me`);
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("heading", { name: /Amina/ })).toBeVisible();
});

test("a failed certificate check is not reported as an unknown certificate", async ({ page }) => {
  const url = `${API}/certificates/verify/BLECA-ABCD-EFGH-JKLM-NPQR`;
  await page.route(url, (route) => route.abort("connectionrefused"));
  await page.goto("/verify/BLECA-ABCD-EFGH-JKLM-NPQR");
  await expect(page.getByText("Couldn't reach the server. Check your connection and try again.")).toBeVisible({ timeout: 10_000 });
  await expect(page.getByText(/No certificate has this code/)).toBeHidden();
  await page.unroute(url);
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText("This certificate is genuine.")).toBeVisible();
});

test("a saved change is not sent twice when the connection drops", async ({ page }) => {
  // Writes are never retried automatically: the first try may already have been applied.
  let posts = 0;
  await page.route(`${API}/courses/c2/enroll`, (route) => { posts += 1; return route.abort("connectionreset"); });
  await logIn(page, "learner");
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.goto("/courses");
  await page.getByRole("article").filter({ hasText: "Web Development Basics" }).getByRole("button", { name: "Enrol" }).click();
  await expect(page.getByText("Couldn't reach the server. Check your connection and try again.")).toBeVisible();
  expect(posts).toBe(1);
});

test("the chosen language is kept after a reload, and English pages don't download Swahili", async ({ page }) => {
  const checks: Promise<void>[] = [];
  const swahiliChunks: string[] = [];
  page.on("response", (r) => {
    if (!/\/_next\/static\/chunks\//.test(r.url())) return;
    checks.push(r.text().then((body) => { if (body.includes("Nyumbani")) swahiliChunks.push(r.url()); }, () => {}));
  });
  await logIn(page, "learner");
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole("heading", { name: /Amina/ })).toBeVisible();
  await page.waitForLoadState("networkidle");
  await Promise.all(checks);
  expect(swahiliChunks).toEqual([]);

  await page.getByRole("button", { name: /Kiswahili/ }).first().click();
  await expect(page.getByRole("link", { name: "Kozi" }).first()).toBeVisible();
  await Promise.all(checks);
  expect(swahiliChunks).toHaveLength(1); // downloaded once someone picks it
  await page.reload();
  await expect(page.getByRole("link", { name: "Kozi" }).first()).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "sw");
});
