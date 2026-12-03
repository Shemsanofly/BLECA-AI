import { expect, logIn, test, confirmInApp } from "./helpers";

test.beforeEach(async ({ page }) => {
  await logIn(page, "admin");
  await expect(page).toHaveURL(/\/dashboard$/);
});

test("find a user by email and change their roles", async ({ page }) => {
  await page.goto("/admin");
  await page.getByPlaceholder("Email or name").fill("baraka@");
  const person = page.getByRole("listitem").filter({ hasText: "Baraka Mushi" });
  await expect(person.getByText("baraka@example.org")).toBeVisible();

  await person.getByLabel("Role", { exact: true }).selectOption("instructor");
  await person.getByRole("button", { name: "Add role" }).click();
  await expect(person.getByRole("button", { name: "Remove Instructor role" })).toBeVisible();

  await person.getByRole("button", { name: "Remove Instructor role" }).click();
  await confirmInApp(page);
  await expect(person.getByRole("button", { name: "Remove Instructor role" })).toHaveCount(0);
  await expect(person.getByRole("button", { name: "Remove Learner role" })).toBeVisible();
});

test("admins cannot remove their own admin role", async ({ page }) => {
  await page.goto("/admin");
  await page.getByPlaceholder("Email or name").fill("admin@example");
  const me = page.getByRole("listitem").filter({ hasText: "(You)" });
  await expect(me.getByText("Administrator")).toBeVisible();
  await expect(me.getByRole("button", { name: "Remove Administrator role" })).toHaveCount(0);
});

test("course editor: reorder, delete, and keep unsaved edits", async ({ page }) => {
  await page.goto("/admin/courses");
  await page.getByRole("button", { name: /Data Basics/ }).click();
  const moduleTitles = page.getByLabel("Module title", { exact: true });
  await expect(moduleTitles.first()).toHaveValue("Spreadsheets");

  // Reorder modules.
  await page.getByRole("region", { name: "Spreadsheets" }).getByRole("button", { name: "Move down" }).first().click();
  await expect(page.getByText("Order saved")).toBeVisible();
  await expect(moduleTitles.first()).toHaveValue("Charts");

  // Edit one lesson without saving, then delete another: the edit must survive the reload.
  const spreadsheets = page.getByRole("region", { name: "Spreadsheets" });
  const firstLesson = spreadsheets.locator("details").first();
  await firstLesson.getByText("Cells and rows").click();
  await firstLesson.getByLabel("Lesson title", { exact: true }).fill("Cells, rows and columns");
  await expect(spreadsheets.getByText("Unsaved changes")).toBeVisible();
  await spreadsheets.getByRole("button", { name: "Delete lesson" }).nth(1).click();
  await confirmInApp(page);
  await expect(page.getByText("Lesson deleted")).toBeVisible();
  await expect(spreadsheets.getByText("Formulas")).toHaveCount(0);
  await expect(firstLesson.getByLabel("Lesson title", { exact: true })).toHaveValue("Cells, rows and columns");

  // Save it.
  await firstLesson.getByRole("button", { name: "Save lesson" }).click();
  await expect(page.getByText("Changes saved")).toBeVisible();
  await expect(spreadsheets.getByText("Unsaved changes")).toHaveCount(0);
});

test("archive a course and restore it as a draft", async ({ page }) => {
  await page.goto("/admin/courses");
  await page.getByRole("button", { name: /Data Basics/ }).click();
  await page.getByRole("button", { name: "Archive course" }).click();
  await confirmInApp(page);
  await expect(page.getByText("Archived courses are hidden from learners.")).toBeVisible();
  await page.getByRole("button", { name: "Restore as draft" }).click();
  await expect(page.getByText("Course restored as a draft")).toBeVisible();
  await expect(page.getByRole("button", { name: "Save course details" })).toBeVisible();
});
