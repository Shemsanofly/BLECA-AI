import { expect, logIn, test, confirmInApp } from "./helpers";

test.beforeEach(async ({ page }) => {
  await logIn(page, "learner");
  await expect(page).toHaveURL(/\/dashboard$/);
});

test("resume a course from the dashboard and complete the next lesson", async ({ page }) => {
  await page.getByRole("link", { name: /Continue/ }).click();
  await expect(page).toHaveURL(/\/courses\/c1$/);
  const lesson = page.locator("article", { has: page.getByRole("heading", { name: "Variables" }) });
  await expect(lesson.getByText("Up next")).toBeVisible();
  await expect(lesson.getByRole("heading", { name: "Variables" })).toBeVisible();
  await expect(lesson.locator("pre code")).toContainText("age = 21"); // Markdown rendered
  await lesson.getByRole("button", { name: "Mark complete" }).click();
  await expect(lesson.getByText("Completed")).toBeVisible();
  await expect(page.getByText("2 of 3 lessons").first()).toBeVisible();
  // Completing a lesson moves on to the next one, opening its module and focusing its title.
  await expect(page.getByRole("heading", { name: "Loops" })).toBeFocused();
  await expect(page.getByRole("status").filter({ hasText: "Up next: Loops" })).toBeAttached();
});

test("finishing the last lesson celebrates and points to the course assessment", async ({ page }) => {
  await page.goto("/courses/c1");
  for (const title of ["Variables", "Loops"]) {
    const lesson = page.locator("article", { has: page.getByRole("heading", { name: title }) });
    await lesson.getByRole("button", { name: "Mark complete" }).click();
    await expect(lesson.getByText("Completed")).toBeVisible();
  }
  await expect(page.getByRole("paragraph").filter({ hasText: "You've finished every lesson!" })).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "You've finished every lesson!" })).toBeAttached();
  await page.getByRole("link", { name: "Take course assessment" }).first().click();
  await expect(page).toHaveURL(/\/courses\/c1\/assessment$/);
});

test("enrol in a course from the catalogue", async ({ page }) => {
  await page.goto("/courses");
  const card = page.locator("article", { hasText: "Web Development Basics" });
  await card.getByRole("button", { name: "Enrol" }).click();
  await card.getByRole("link", { name: "Open course" }).click();
  await expect(page.getByRole("heading", { name: "Web Development Basics" })).toBeVisible();
});

test("take the course quiz", async ({ page }) => {
  await page.goto("/courses/c1/assessment");
  await page.getByRole("button", { name: "Start" }).click();
  await page.getByText("age = 21").click();
  await expect(page.getByText("1 of 1 answered")).toBeVisible();
  await page.getByRole("button", { name: "Submit" }).click();
  await expect(page.getByRole("heading", { name: "Assessment passed" })).toBeVisible();
  await expect(page.getByText("100%")).toBeVisible();
});

test("a tutor answer that fails part-way is removed and the question given back", async ({ page }) => {
  await page.goto("/tutor");
  const box = page.getByLabel("Ask a question…");
  await box.fill("Is there an outage?");
  await box.press("Enter");
  await expect(page.getByText("names a value")).toBeVisible();
  await expect(page.getByText("The AI service had a problem. Please try again.")).toBeVisible();
  await expect(page.getByText("names a value")).toHaveCount(0);
  await expect(box).toHaveValue("Is there an outage?");
  await expect(page).toHaveURL(/\/tutor$/);
});

test("tutor answers cite sources, and history survives a reload", async ({ page }) => {
  await page.goto("/tutor");
  await page.getByLabel("Ask a question…").fill("What is a variable?");
  await page.getByLabel("Ask a question…").press("Enter");
  // The answer appears while it is being written, then gains its badge and sources.
  await expect(page.getByTestId("tutor-writing")).toBeVisible();
  await expect(page.getByText("names a value")).toBeVisible();
  await expect(page.getByText("From course materials")).toBeVisible();
  await expect(page.getByTestId("tutor-writing")).toHaveCount(0);
  await expect(page.getByText("Python handbook")).toBeVisible();
  await expect(page.getByText("p. 4")).toBeVisible();
  await expect(page).toHaveURL(/\/tutor\?c=cv1$/);
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.getByRole("button", { name: "Copy answer" }).click();
  await expect(page.getByRole("button", { name: "Copied" })).toBeVisible();

  await page.reload();
  await expect(page.getByText("What is a variable?").last()).toBeVisible();
  await expect(page.getByText("Create a variable called")).toBeVisible();

  // Open history (a drawer on phones), then delete the conversation.
  const historyButton = page.getByRole("button", { name: "History" });
  if (await historyButton.isVisible()) await historyButton.click();
  await page.getByRole("button", { name: "Delete conversation: What is a variable?" }).click();
  await confirmInApp(page);
  await expect(page.getByText("No past conversations yet.").filter({ visible: true })).toBeVisible();
  await expect(page).toHaveURL(/\/tutor$/);
});

test("each answer shows how it was checked against the course materials", async ({ page }) => {
  await page.goto("/tutor");
  const box = page.getByLabel("Ask a question…");

  // Nothing in the learner's courses is close enough: general guidance, and the trail says why.
  await box.fill("What is blockchain?");
  await box.press("Enter");
  await expect(page.getByText("General guidance").first()).toBeVisible();
  await expect(page.getByTestId("tutor-writing")).toHaveCount(0);
  const check = page.getByRole("button", { name: "How this answer was checked" });
  await expect(check).toHaveAttribute("aria-expanded", "false");
  await check.click();
  await expect(check).toHaveAttribute("aria-expanded", "true");
  const trail = page.getByTestId("evidence-trail");
  await expect(trail.getByText("No excerpt in your courses was close enough")).toBeVisible();
  await expect(trail.getByText("Below the line")).toHaveCount(3);
  await expect(trail.getByText("Relevance 0.31")).toBeVisible();

  // A covered question: the cited excerpt is marked, the others show why they were not used.
  await box.fill("What is a list?");
  await box.press("Enter");
  // Wait for the second answer to finish before opening its trail.
  await expect(page.getByText("From course materials")).toBeVisible();
  await expect(page.getByRole("button", { name: "How this answer was checked" })).toHaveCount(2);
  await page.getByRole("button", { name: "How this answer was checked" }).last().click();
  const second = page.getByTestId("evidence-trail").last();
  await expect(second.getByText("Answered from your course materials. 2 of 3 excerpts")).toBeVisible();
  await expect(second.getByText("Cited", { exact: true })).toHaveCount(1);
  await expect(second.getByText("Not cited", { exact: true })).toHaveCount(1);

  // The trail is saved with the answer.
  await page.reload();
  await expect(page.getByRole("button", { name: "How this answer was checked" })).toHaveCount(2);
});

test("rate a tutor answer, add what was wrong, and ask a suggested follow-up", async ({ page }) => {
  await page.goto("/tutor");
  const box = page.getByLabel("Ask a question…");
  await box.fill("What is a variable?");
  await box.press("Enter");
  await expect(page.getByText("From course materials")).toBeVisible();

  // Rating: not helpful opens an optional note; the choice survives a reload.
  const notHelpful = page.getByRole("button", { name: "Not helpful" });
  await notHelpful.click();
  await expect(notHelpful).toHaveAttribute("aria-pressed", "true");
  await page.getByLabel("What was wrong with this answer? (optional)").fill("It needs an example with text.");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(page.getByText("Thanks for your feedback.")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "Not helpful" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Helpful", exact: true }).click();
  await expect(page.getByRole("button", { name: "Helpful", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "Not helpful" })).toHaveAttribute("aria-pressed", "false");

  // Suggested follow-ups sit under the latest answer and ask with one tap.
  const next = page.getByRole("list", { name: "Ask next" });
  await next.getByRole("button", { name: "How do I change a variable?" }).click();
  await expect(page.getByText("How do I change a variable?").first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Copy answer" })).toHaveCount(2);
  await expect(page.getByRole("list", { name: "Ask next" })).toHaveCount(1);
});

test("stop a tutor answer part-way", async ({ page }) => {
  await page.goto("/tutor");
  const box = page.getByLabel("Ask a question…");
  await box.fill("Explain variables slowly");
  await box.press("Enter");
  await expect(page.getByText("names a value")).toBeVisible();
  await page.getByRole("button", { name: "Stop answer" }).click();

  // What was written stays, marked as not saved; nothing can be rated and no conversation is created.
  await expect(page.getByText("Stopped. This answer wasn't saved.")).toBeVisible();
  await expect(page.getByTestId("tutor-writing")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Not helpful" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Stop answer" })).toHaveCount(0);
  await expect(page).toHaveURL(/\/tutor$/);
  const shown = await page.getByText("names a value").textContent();
  await page.waitForTimeout(800);
  expect(await page.getByText("names a value").textContent()).toBe(shown);

  // Escape stops too.
  await box.fill("Explain loops slowly");
  await box.press("Enter");
  await expect(page.getByTestId("tutor-writing")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByText("Stopped. This answer wasn't saved.")).toHaveCount(2);
});

test("an answer a learner rates not helpful reaches the staff review queue", async ({ page }) => {
  await page.goto("/tutor");
  const box = page.getByLabel("Ask a question…");
  await box.fill("What is a list?");
  await box.press("Enter");
  await expect(page.getByText("From course materials")).toBeVisible();
  await page.getByRole("button", { name: "Not helpful" }).click();
  await page.getByLabel("What was wrong with this answer? (optional)").fill("I wanted an example with numbers.");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(page.getByText("Thanks for your feedback.")).toBeVisible();

  // Staff see it first in "Not helpful", with the learner's note but not their name.
  await page.context().clearCookies();
  await page.evaluate(() => localStorage.clear());
  await logIn(page, "admin");
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.goto("/admin/tutor-answers");
  const first = page.getByRole("region", { name: "Answers to check" }).getByRole("article").first();
  await expect(first).toContainText("What is a list?");
  await expect(first).toContainText("I wanted an example with numbers.");
  await expect(first).not.toContainText("Amina");
  await expect(page.getByText("9 of 13 ratings")).toBeVisible();
});
