import { expect, logIn, test, confirmInApp } from "./helpers";

test("staff grade a written answer from the review queue", async ({ page }) => {
  await logIn(page, "admin");
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.goto("/admin");
  await page.getByRole("main").getByRole("link", { name: /^Reviews/ }).click();
  await page.getByRole("link", { name: /Amina Juma/ }).click();
  await expect(page.getByText("It repeats code many times.")).toBeVisible();
  await expect(page.getByText("Runs a block of code repeatedly")).toBeVisible();
  await page.getByLabel("Points (out of 3)").fill("2");
  await page.getByLabel("Comment for the learner (optional)").fill("Good, mention repetition.");
  await page.getByRole("button", { name: "Save grades" }).click();
  await expect(page.getByText("Grades saved and score updated")).toBeVisible();
  await expect(page.getByText("Score: 75%")).toBeVisible();
  await page.getByRole("link", { name: "Back to reviews" }).click();
  await expect(page.getByText(/Nothing to review/)).toBeVisible();
});

test("an admin assigns a mentor, the mentor logs a session, and the learner sees it", async ({ page, context }) => {
  await logIn(page, "admin");
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.goto("/admin/mentoring");
  await page.getByPlaceholder("Email or name").fill("amina");
  await page.getByRole("button", { name: /Amina Juma/ }).click();
  await page.getByRole("button", { name: "Assign" }).click();
  await expect(page.getByText("Mentor assigned")).toBeVisible();
  await expect(page.getByRole("list").getByText("Amina Juma")).toBeVisible();

  await context.clearCookies();
  await logIn(page, "mentor");
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.getByRole("link", { name: "Mentees" }).first().click();
  await expect(page.getByRole("heading", { name: "Amina Juma" })).toBeVisible();
  await page.getByLabel("Date and time").fill("2026-12-20T15:00");
  await page.getByLabel("Notes (optional)").fill("Portfolio review");
  await page.getByRole("button", { name: "Add session" }).click();
  await expect(page.getByText("Portfolio review")).toBeVisible();

  await context.clearCookies();
  await logIn(page, "learner");
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByText("Neema Mentor")).toBeVisible();
  await expect(page.getByText("Portfolio review")).toBeVisible();
});

test("the Mentees page tells a mentor when their saved profile keeps them out of matching", async ({ page }) => {
  await logIn(page, "mentor");
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.goto("/mentor");
  const expertise = page.getByLabel("Expertise (comma separated)");
  await expect(expertise).toHaveValue("web, javascript");
  await expect(page.getByText(/Admins use it to match you/)).toHaveCount(0);

  await expertise.fill("");
  await expect(page.getByText(/Admins use it to match you/)).toHaveCount(0); // not until it's saved
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByText(/Admins use it to match you/)).toBeVisible();

  await page.getByLabel("Available for new mentees").uncheck();
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByText(/Admins can't match new learners to you/)).toBeVisible();

  await expertise.fill("web, javascript");
  await page.getByLabel("Available for new mentees").check();
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByText("Profile saved")).toBeVisible();
  await expect(page.getByText(/Admins (use it|can't match)/)).toHaveCount(0);
});

test("a learner opens their certificate and anyone can verify it", async ({ page, context }) => {
  await logIn(page, "learner");
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.getByRole("link", { name: /Web Development Basics.*Issued/ }).click();
  await expect(page.getByText("Certificate of completion")).toBeVisible();
  await expect(page.getByRole("main").getByText("Amina Juma")).toBeVisible();

  await context.clearCookies();
  await page.goto("/verify");
  await page.getByLabel("Certificate code").fill("bleca-abcd-efgh-jklm-npqr");
  await page.getByRole("button", { name: "Verify" }).click();
  await expect(page.getByText("This certificate is genuine.")).toBeVisible();
  await page.goto("/verify/BLECA-NOPE");
  await expect(page.getByText(/No certificate has this code/)).toBeVisible();
});

test("an admin revokes a certificate and verification shows it", async ({ page }) => {
  await logIn(page, "admin");
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.goto("/admin/certificates");
  await page.getByRole("button", { name: "Revoke" }).click();
  await confirmInApp(page);
  await expect(page.getByText("Certificate revoked")).toBeVisible();
  await page.goto("/verify/BLECA-ABCD-EFGH-JKLM-NPQR");
  await expect(page.getByText(/has been revoked/)).toBeVisible();
});

test("visited pages still open offline", async ({ page, context }) => {
  await page.goto("/login");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload(); // now controlled by the service worker, which caches the page
  await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
  await expect(page.getByText(/You're offline/)).toBeVisible();
  await page.goto("/signup"); // never visited: the offline page
  await expect(page.getByRole("heading", { name: "You're offline" })).toBeVisible();
  await context.setOffline(false);
});

test("the learner is notified of a review and sees the feedback in My results", async ({ page, context }) => {
  await logIn(page, "learner");
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.goto("/results");
  await expect(page.getByText("Waiting for review").first()).toBeVisible();

  await context.clearCookies();
  await logIn(page, "admin");
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.goto("/admin/reviews/55555555-5555-4555-8555-555555555555");
  await page.getByLabel("Points (out of 3)").fill("3");
  await page.getByLabel("Comment for the learner (optional)").fill("Exactly right.");
  await page.getByRole("button", { name: "Save grades" }).click();
  await expect(page.getByText("Grades saved and score updated")).toBeVisible();

  await context.clearCookies();
  await logIn(page, "learner");
  await expect(page).toHaveURL(/\/dashboard$/);
  const bell = page.getByRole("button", { name: /Notifications, 1 unread/ });
  await expect(bell).toBeVisible();
  await bell.click();
  const panel = page.getByRole("region", { name: "Notifications" });
  await expect(panel.getByText("Your answers in Placement assessment were reviewed. Your score is now 100%.")).toBeVisible();
  await panel.getByLabel("Also email me").uncheck();
  await panel.getByRole("link", { name: /were reviewed/ }).click();
  await expect(page).toHaveURL(/\/results$/);
  await expect(page.getByText("Exactly right.")).toBeVisible();
  await expect(page.getByText("3 of 3 points")).toBeVisible();
  await expect(page.getByRole("button", { name: "Notifications" })).toBeVisible(); // nothing unread now
});
