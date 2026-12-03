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
