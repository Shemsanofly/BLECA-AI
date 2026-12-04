import { expect, test } from "./helpers";

test("a new learner signs up, completes their profile and placement, and gets a roadmap", async ({ page }) => {
  await page.goto("/signup");
  await page.getByLabel("Full name").fill("Zawadi Mrema");
  await page.getByLabel("Email").fill("zawadi@example.org");
  await page.getByLabel("Password", { exact: true }).fill("a-long-passphrase");
  await page.getByRole("button", { name: "Create account" }).click();

  // Profile, then the AI's suggested starting point.
  await expect(page).toHaveURL(/\/onboarding$/);
  await page.getByLabel("Interests (comma separated)").fill("web, python");
  await page.getByLabel("Your goals").fill("Build websites for local businesses");
  const next = page.getByRole("button", { name: "Continue" });
  await expect(next).toBeDisabled(); // consent comes first
  await page.getByLabel(/I agree that BLECA may process my learning data/).check();
  await next.click();
  await expect(page.getByRole("heading", { name: "Your starting point" })).toBeVisible();
  await expect(page.getByText("Web development")).toBeVisible();

  // Placement assessment, with a written answer left for a reviewer.
  await page.getByRole("link", { name: "Take the skills assessment" }).click();
  await page.getByRole("button", { name: "Start" }).click();
  await page.getByLabel("HyperText Markup Language").check();
  await page.getByLabel("Explain what a loop does.").fill("It runs the same code again and again.");
  await page.getByRole("button", { name: "Submit" }).click();
  await expect(page.getByRole("heading", { name: "Your results" })).toBeVisible();
  await expect(page.getByText("A reviewer will grade your written answers")).toBeVisible();

  // Roadmap, then enrol in a course from it.
  await page.getByRole("link", { name: "Get your AI roadmap" }).click();
  await page.getByRole("button", { name: "Generate roadmap" }).click();
  const web = page.getByRole("listitem").filter({ hasText: "Web Development Basics" });
  await web.getByRole("button", { name: "Enrol" }).click();
  await expect(web.getByText("Enrolled")).toBeVisible();
  await web.getByRole("link", { name: "Open course" }).click();
  await expect(page.getByRole("heading", { name: "Web Development Basics" })).toBeVisible();
});

test("signing up with an email that already has an account shows the error", async ({ page }) => {
  await page.goto("/signup");
  await page.getByLabel("Full name").fill("Amina Juma");
  await page.getByLabel("Email").fill("learner@example.org");
  await page.getByLabel("Password", { exact: true }).fill("a-long-passphrase");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("User already registered")).toBeVisible();
  await expect(page).toHaveURL(/\/signup$/);
});
