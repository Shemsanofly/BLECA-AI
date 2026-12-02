import { expect, logIn, test } from "./helpers";

test("signed-out visitors are sent to log in, then returned to where they were going", async ({ page }) => {
  await page.goto("/courses/c1");
  await expect(page).toHaveURL(/\/login\?next=%2Fcourses%2Fc1$/);
  await logIn(page, "learner", page.url());
  await expect(page).toHaveURL(/\/courses\/c1$/);
  await expect(page.getByRole("heading", { name: "Python for Beginners" })).toBeVisible();
});

test("a ?next= pointing at another site is ignored", async ({ page }) => {
  await logIn(page, "learner", "/login?next=//evil.example");
  await expect(page).toHaveURL(/\/dashboard$/);
});

test("signed-in users skip the login and landing pages", async ({ page }) => {
  await logIn(page, "learner");
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.goto("/login");
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.goto("/");
  await expect(page).toHaveURL(/\/dashboard$/);
});

test("a wrong password shows the error", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill("learner@example.org");
  await page.getByLabel("Password", { exact: true }).fill("wrong-password");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Invalid login credentials" })).toBeVisible();
});

test("signing out protects the app again", async ({ page }) => {
  await logIn(page, "learner");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login/);
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login\?next=%2Fdashboard/);
});

test("forgot password sends a reset link", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("link", { name: "Forgot password?" }).click();
  // Wait for the new page, or the email could be typed into the login form as it unmounts.
  await expect(page.getByRole("heading", { name: "Reset your password" })).toBeVisible();
  await page.getByLabel("Email").fill("learner@example.org");
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(page.getByText(/a reset link is on its way/)).toBeVisible();
});

test("a valid reset link lets the user choose a new password", async ({ page }) => {
  await page.goto("/reset-password?token_hash=valid&type=recovery");
  await expect(page).toHaveURL(/\/reset-password$/); // token removed from the address bar
  await page.getByLabel("New password", { exact: true }).fill("a-new-password");
  await page.getByLabel("Confirm new password").fill("a-new-password");
  await page.getByRole("button", { name: "Save new password" }).click();
  await expect(page.getByText(/Your password has been changed/)).toBeVisible();
  await expect(page).toHaveURL(/\/dashboard$/);
});

test("an expired reset link offers a new one", async ({ page }) => {
  await page.goto("/reset-password?token_hash=expired&type=recovery");
  await expect(page.getByText(/invalid or has expired/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Request a new link" })).toBeVisible();
});
