import type { Page } from "@playwright/test";
import { expect, logIn, test } from "./helpers";

const DARK_PAGE = "rgb(21, 20, 18)"; // --paper in the dark palette
const LIGHT_PAGE = "rgb(246, 244, 239)";

const isDark = (page: Page) => page.evaluate(() => document.documentElement.classList.contains("dark"));

/** Records the page background on the very first frame, before React has loaded. */
async function watchFirstPaint(page: Page) {
  await page.addInitScript(() => {
    requestAnimationFrame(() => {
      (window as any).__firstBg = getComputedStyle(document.body).backgroundColor;
    });
  });
}
const firstPaint = (page: Page) => page.waitForFunction(() => (window as any).__firstBg).then((h) => h.jsonValue());

test("dark theme can be switched on, is kept after a reload, and never flashes light", async ({ page }) => {
  await watchFirstPaint(page);
  await logIn(page, "learner");
  await expect(page).toHaveURL(/\/dashboard$/);
  expect(await isDark(page)).toBe(false);

  const toggle = page.getByRole("button", { name: "Dark theme" }).first();
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  expect(await isDark(page)).toBe(true);
  await expect(page.locator("body")).toHaveCSS("background-color", DARK_PAGE);

  await page.reload();
  expect(await firstPaint(page)).toBe(DARK_PAGE);
  await expect(page.getByRole("button", { name: "Dark theme" }).first()).toHaveAttribute("aria-pressed", "true");

  // The public pages share the choice.
  await page.goto("/privacy");
  expect(await firstPaint(page)).toBe(DARK_PAGE);
});

test.describe("on a device set to dark", () => {
  test.use({ colorScheme: "dark" });

  test("the app follows the device until someone picks a theme on the Account page", async ({ page }) => {
    await watchFirstPaint(page);
    await page.goto("/login");
    expect(await firstPaint(page)).toBe(DARK_PAGE);
    await logIn(page, "learner");
    await expect(page).toHaveURL(/\/dashboard$/);

    await page.goto("/account");
    const appearance = page.getByRole("group", { name: "Appearance" });
    await expect(appearance.getByRole("radio", { name: "Match this device" })).toBeChecked();
    expect(await isDark(page)).toBe(true);

    await appearance.getByText("Light", { exact: true }).click();
    await expect(appearance.getByRole("radio", { name: "Light" })).toBeChecked();
    expect(await isDark(page)).toBe(false);
    await page.reload();
    expect(await firstPaint(page)).toBe(LIGHT_PAGE);

    await page.getByRole("group", { name: "Appearance" }).getByText("Match this device").click();
    expect(await isDark(page)).toBe(true);
  });
});

test("certificates print and show as a light document in the dark theme", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("theme", "dark"));
  await logIn(page, "learner");
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.goto("/certificates/BLECA-ABCD-EFGH-JKLM-NPQR");
  const certificate = page.locator("article.certificate");
  await expect(certificate).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await page.emulateMedia({ media: "print" });
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await expect(page.getByText("Amina Juma").first()).toHaveCSS("color", /rgb\((1[0-9]|2[0-9]|3[0-9]), /); // dark ink, not light text
});
