import { expect, logIn, test } from "./helpers";

test("pages are served with security headers", async ({ page }) => {
  const response = await page.goto("/login");
  const headers = response!.headers();
  expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(headers["content-security-policy"]).toContain("connect-src 'self' http://localhost:54321");
  expect(headers["x-frame-options"]).toBe("DENY");
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["x-powered-by"]).toBeUndefined();
});

test("the privacy notice is public, bilingual, and linked from signup", async ({ page }) => {
  await page.goto("/signup");
  await page.getByRole("link", { name: "privacy notice" }).click();
  await expect(page.getByRole("heading", { name: "Privacy notice" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Your rights" })).toBeVisible();
  await page.getByRole("button", { name: /Kiswahili/ }).click();
  await expect(page.getByRole("heading", { name: "Ilani ya faragha" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Haki zako" })).toBeVisible();
});

test("a learner downloads their data", async ({ page }) => {
  await logIn(page, "learner");
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.getByRole("link", { name: "Account" }).click();
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Download my data" }).click(),
  ]);
  expect(download.suggestedFilename()).toBe("bleca-my-data-2026-12-02.json");
  const file = JSON.parse(await (await download.createReadStream()).toArray().then((c) => Buffer.concat(c).toString()));
  expect(file.profile.email).toBe("learner@example.org");
});

test("a learner deletes their account and can no longer sign in", async ({ page }) => {
  await logIn(page, "learner");
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.goto("/account");
  const button = page.getByRole("button", { name: "Delete my account permanently" });
  await expect(button).toBeDisabled();
  await page.getByLabel("Type DELETE to confirm").fill("DELETE");
  await button.click();
  await expect(page.getByText("Your account and your data have been deleted.")).toBeVisible();
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login/);
  await logIn(page, "learner");
  await expect(page.getByRole("alert").filter({ hasText: "Invalid login credentials" })).toBeVisible();
});

test("crashes in the browser are reported to the backend", async ({ page, request }) => {
  await page.goto("/login");
  // The reporter is attached once the app has started in the browser.
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => { setTimeout(() => { throw new Error("Test crash for reporting"); }); });
  await expect.poll(async () => (await (await request.get("http://localhost:54321/__client-errors")).json())
    .map((e: { message: string }) => e.message)).toContain("Test crash for reporting");
});
