import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, logIn, test } from "./helpers";

/** Fail on any WCAG 2.1 A/AA violation axe can detect automatically. */
let expectedDark = false;

async function audit(page: Page, label: string) {
  await page.waitForLoadState("networkidle");
  expect(await page.evaluate(() => document.documentElement.classList.contains("dark")), `${label}: theme`).toBe(expectedDark);
  // Audit the settled page: let entrance fades finish (looping animations are ignored).
  await page.evaluate(() => Promise.all(document.getAnimations()
    .filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {}))));
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  const summary = violations.map((v) => `${v.id} (${v.impact}): ${v.help}\n    ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join("\n    ")}`);
  expect(summary, `${label} has accessibility violations`).toEqual([]);
}

// Every page is audited in both themes. The device's dark setting is emulated, which also
// checks that the app follows it when nobody has picked a theme.
for (const scheme of ["light", "dark"] as const) {
test.describe(`${scheme} theme`, () => {
  test.use({ colorScheme: scheme });
  // audit() checks the theme really applied before each axe run.
  test.beforeEach(() => { expectedDark = scheme === "dark"; });

  test("public pages", async ({ page }) => {
    for (const path of ["/", "/login", "/signup", "/forgot-password", "/privacy", "/verify", "/verify/BLECA-ABCD-EFGH-JKLM-NPQR", "/offline"]) {
      await page.goto(path);
      await audit(page, path);
    }
  });

  test("learner pages", async ({ page }) => {
    await logIn(page, "learner");
    await expect(page).toHaveURL(/\/dashboard$/);
    for (const path of ["/dashboard", "/courses", "/courses/c1", "/roadmap", "/onboarding", "/results", "/account", "/certificates/BLECA-ABCD-EFGH-JKLM-NPQR"]) {
      await page.goto(path);
      await audit(page, path);
    }
    await page.goto("/dashboard");
    await page.getByRole("button", { name: /^Notifications/ }).click();
    await expect(page.getByRole("region", { name: "Notifications" })).toBeVisible();
    await audit(page, "notifications panel");
    await page.keyboard.press("Escape");
    await page.goto("/courses/c1/assessment");
    await page.getByRole("button", { name: "Start" }).click();
    await audit(page, "course quiz");
    await page.goto("/tutor");
    await page.getByLabel("Ask a question…").fill("What is a variable?");
    await page.getByLabel("Ask a question…").press("Enter");
    await expect(page.getByText("Python handbook")).toBeVisible();
    await audit(page, "tutor with an answer");
    await page.getByRole("button", { name: "Not helpful" }).click();
    await expect(page.getByLabel("What was wrong with this answer? (optional)")).toBeVisible();
    await audit(page, "tutor feedback form");
  });

  test("staff and mentor pages", async ({ page, context }) => {
    await logIn(page, "admin");
    await expect(page).toHaveURL(/\/dashboard$/);
    for (const path of ["/admin", "/admin/reviews", "/admin/reviews/55555555-5555-4555-8555-555555555555", "/admin/mentoring", "/admin/certificates", "/admin/tutor-answers"]) {
      await page.goto(path);
      await audit(page, path);
    }
    await page.goto("/admin");
    await page.getByPlaceholder("Email or name").fill("example.org");
    await expect(page.getByText("baraka@example.org")).toBeVisible();
    await audit(page, "role search results");
    await page.goto("/admin/courses");
    await page.getByRole("button", { name: /Data Basics/ }).click();
    await expect(page.getByLabel("Module title", { exact: true }).first()).toBeVisible();
    await audit(page, "course editor");
    await page.goto("/admin/courses/ac1/preview");
    await expect(page.getByText("Learner preview")).toBeVisible();
    await audit(page, "learner preview");
    await page.goto("/admin/courses/ac1/analytics");
    await expect(page.getByRole("heading", { name: "Where learners stop" })).toBeVisible();
    await audit(page, "course analytics");

    await context.clearCookies();
    await logIn(page, "mentor");
    await expect(page).toHaveURL(/\/dashboard$/);
    await page.goto("/mentor");
    await audit(page, "/mentor");
  });
});
}

test("keyboard users can skip to the content and pages have their own titles", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium");
  await logIn(page, "learner");
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.goto("/courses");
  await expect(page).toHaveTitle("Courses · BLECA AI");
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Skip to main content" });
  await expect(skip).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#main$/);
});
