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

test("course editor: reorder, delete, and keep edits that are still saving", async ({ page }) => {
  await page.goto("/admin/courses");
  await page.getByRole("button", { name: /Data Basics/ }).click();
  const moduleTitles = page.getByLabel("Module title", { exact: true });
  await expect(moduleTitles.first()).toHaveValue("Spreadsheets");

  // Reorder modules.
  await page.getByRole("region", { name: "Spreadsheets" }).getByRole("button", { name: "Move down" }).first().click();
  await expect(page.getByText("Order saved")).toBeVisible();
  await expect(moduleTitles.first()).toHaveValue("Charts");

  // Edit one lesson, then delete another straight away: the edit must survive the reload and still save.
  const spreadsheets = page.getByRole("region", { name: "Spreadsheets" });
  const firstLesson = spreadsheets.locator("details").first();
  await firstLesson.getByText("Cells and rows").click();
  const saved = page.waitForRequest((r) => r.method() === "PATCH" && r.url().endsWith("/lessons/al1"));
  await firstLesson.getByLabel("Lesson title", { exact: true }).fill("Cells, rows and columns");
  await spreadsheets.getByRole("button", { name: "Delete lesson" }).nth(1).click();
  await confirmInApp(page);
  await expect(page.getByText("Lesson deleted")).toBeVisible();
  await expect(spreadsheets.getByText("Formulas")).toHaveCount(0);
  await expect(firstLesson.getByLabel("Lesson title", { exact: true })).toHaveValue("Cells, rows and columns");
  expect((await saved).postDataJSON().title).toBe("Cells, rows and columns");
  await expect(page.getByText("All changes saved")).toBeVisible();
});

test("course editor saves changes automatically, waits for fixes and retries failures", async ({ page }) => {
  const dialogs: string[] = [];
  page.on("dialog", (d) => dialogs.push(d.message()));
  await page.goto("/admin/courses");
  await page.getByRole("button", { name: /Data Basics/ }).click();
  await expect(page.getByText("Changes save automatically")).toBeVisible();
  const lesson = page.getByRole("region", { name: "Spreadsheets" }).locator("details").first();
  await lesson.getByText("Cells and rows").click();
  const title = lesson.getByLabel("Lesson title", { exact: true });
  const patches: string[] = [];
  page.on("request", (r) => { if (r.method() === "PATCH" && r.url().endsWith("/lessons/al1")) patches.push(r.postDataJSON().title); });

  // An empty title can't be saved: nothing is sent, and the editor says why.
  await title.fill("");
  await expect(lesson.getByText("The lesson needs a title.")).toBeVisible();
  await expect(page.getByRole("button", { name: "1 change can't be saved yet" })).toBeVisible();
  await page.waitForTimeout(1500);
  expect(patches).toEqual([]);

  // Once fixed it saves by itself.
  await title.fill("Cells");
  await expect(page.getByText("All changes saved")).toBeVisible();
  expect(patches).toEqual(["Cells"]);

  // A failed save waits for "Try again" instead of retrying in a loop.
  let fail = true;
  await page.route("**/api/v1/admin/courses/ac1/modules/*/lessons/al1", (route) => {
    if (route.request().method() !== "PATCH" || !fail) return route.fallback();
    return route.fulfill({ status: 503, contentType: "application/json", headers: { "Access-Control-Allow-Origin": "*" }, body: JSON.stringify({ detail: "The server is busy." }) });
  });
  await title.fill("Cells and ranges");
  await expect(lesson.getByText("The server is busy.")).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "Couldn't save" })).toBeAttached();
  fail = false;
  await page.getByRole("navigation", { name: "Course sections" }).getByRole("button", { name: /Try again/ }).click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  expect(patches.at(-1)).toBe("Cells and ranges");

  // Following a link straight after typing saves first, without asking.
  const course = page.waitForRequest((r) => r.method() === "PATCH" && r.url().endsWith("/admin/courses/ac1"));
  await page.getByLabel("Course title", { exact: true }).fill("Data Basics 101");
  await page.getByRole("link", { name: "Analytics" }).click();
  expect((await course).postDataJSON().title).toBe("Data Basics 101");
  await expect(page).toHaveURL(/\/admin\/courses\/ac1\/analytics$/);
  expect(dialogs).toEqual([]);
});

test("archive a course and restore it as a draft", async ({ page }) => {
  await page.goto("/admin/courses");
  await page.getByRole("button", { name: /Data Basics/ }).click();
  await page.getByRole("button", { name: "Archive course" }).click();
  await confirmInApp(page);
  await expect(page.getByText("Archived courses are hidden from learners.")).toBeVisible();
  await page.getByRole("button", { name: "Restore as draft" }).click();
  await expect(page.getByText("Course restored as a draft")).toBeVisible();
  await expect(page.getByLabel("Course title", { exact: true })).toBeEnabled();
});

test("the publish checklist shows what's missing and publishing needs a quiz and saved changes", async ({ page }) => {
  await page.goto("/admin/courses");
  await page.getByRole("button", { name: /Data Basics/ }).click();
  const checklist = page.getByRole("region", { name: "Ready to publish?" });
  const item = (text: string) => checklist.getByRole("listitem").filter({ hasText: text });
  await expect(item("Every module has lessons")).toContainText("Not done yet");
  await expect(item("Every module has lessons")).toContainText("Missing in: Charts");
  await expect(item("At least one lesson has content")).toContainText("Done");
  const publish = page.getByRole("button", { name: "Publish course" });

  // Learners can only complete a course by passing its quiz, so publishing needs one.
  await expect(item("The course assessment is saved")).toContainText("Not done yet");
  await expect(publish).toBeDisabled();
  const quiz = page.locator("#course-assessment");
  await quiz.getByLabel("Assessment title").fill("Spreadsheet check");
  await quiz.getByLabel("Question", { exact: true }).fill("Which symbol starts a formula?");
  // Saved by itself once every field is filled in.
  await expect(quiz.getByText("Question 1: fill in every answer option.")).toBeVisible();
  for (const [i, text] of ["=", "#", "+", "$"].entries()) await quiz.getByLabel(`Option ${i + 1}`, { exact: true }).fill(text);
  await expect(item("The course assessment is saved")).toContainText("Done");
  await expect(publish).toBeEnabled();

  // A change that can't be saved would be lost on publishing, so it blocks publishing until fixed.
  await page.getByLabel("Course title", { exact: true }).fill("");
  await expect(item("All changes are saved")).toContainText("Not done yet");
  await expect(publish).toBeDisabled();
  await expect(page.getByText("Finish the items needed to publish first.")).toBeVisible();
  await page.getByLabel("Course title", { exact: true }).fill("Data Basics 101");
  await expect(item("All changes are saved")).toContainText("Done");
  await expect(publish).toBeEnabled();

  // Recommended items don't block, but the confirmation mentions them.
  await publish.click();
  await expect(page.getByRole("alertdialog")).toContainText("recommended items aren't done yet");
  await confirmInApp(page);
  await expect(page.getByText("Course published")).toBeVisible();
  await expect(checklist).toHaveCount(0);
});

test("assessment questions can have between 2 and 12 options", async ({ page }) => {
  await page.goto("/admin/courses");
  await page.getByRole("button", { name: /Data Basics/ }).click();
  const quiz = page.locator("#course-assessment");
  const options = quiz.getByLabel(/^Option \d+$/);
  await quiz.getByLabel("Assessment title").fill("Spreadsheet check");
  await quiz.getByLabel("Question", { exact: true }).fill("Which symbol starts a formula?");

  await quiz.getByRole("button", { name: "Add option" }).click();
  await expect(options).toHaveCount(5);
  for (const [i, text] of ["#", "=", "+", "$", "@"].entries()) await options.nth(i).fill(text);

  // Removing the correct option moves the answer to the first remaining one.
  await quiz.getByRole("button", { name: "Remove option 1" }).click();
  await expect(options).toHaveCount(4);
  await expect(options.first()).toHaveValue("=");
  await expect(quiz.getByLabel("Mark correct answer").first()).toBeChecked();

  // A multi-select question can't be saved without a correct answer.
  await quiz.getByLabel("Question 1", { exact: true }).selectOption("multi");
  await quiz.getByLabel("Mark correct answer").first().uncheck();
  await expect(quiz.getByText("Mark at least one correct answer.", { exact: true })).toBeVisible();
  await expect(quiz.getByText("Question 1: mark at least one correct answer.")).toBeVisible();
  const saved = page.waitForRequest((r) => r.url().endsWith("/admin/courses/ac1/assessment") && r.method() === "PUT"
    && r.postDataJSON().questions[0].type === "multi");
  await quiz.getByLabel("Mark correct answer").first().check();

  const body = (await saved).postDataJSON();
  expect(body.questions[0].options.map((o: { text: string }) => o.text)).toEqual(["=", "+", "$", "@"]);
  expect(body.questions[0].correct_answer).toEqual(["b"]);
  await expect(page.getByRole("region", { name: "Ready to publish?" }).getByRole("listitem")
    .filter({ hasText: "The course assessment is saved" })).toContainText("Done");
});

test("preview a course as a learner, including the quiz, without saving anything", async ({ page, context }) => {
  await page.goto("/admin/courses");
  await page.getByRole("button", { name: /Data Basics/ }).click();
  const quiz = page.locator("#course-assessment");
  await quiz.getByLabel("Assessment title").fill("Spreadsheet check");
  await quiz.getByLabel("Question", { exact: true }).fill("Which symbol starts a formula?");
  for (const [i, text] of ["=", "#", "+", "$"].entries()) await quiz.getByLabel(`Option ${i + 1}`, { exact: true }).fill(text);
  await expect(page.getByText("All changes saved")).toBeVisible();

  // The preview opens in a new tab, so the editor stays as it was.
  const [preview] = await Promise.all([context.waitForEvent("page"), page.getByRole("link", { name: /Preview as learner/ }).click()]);
  await expect(preview.getByText("Learner preview")).toBeVisible();
  await expect(preview.getByRole("heading", { level: 1, name: "Data Basics" })).toBeVisible();
  await expect(preview.getByText("A cell holds one value.")).toBeVisible();

  // Marking lessons complete only changes the preview: nothing is sent to the server.
  let completions = 0;
  preview.on("request", (r) => { if (r.url().includes("/complete")) completions++; });
  await preview.getByRole("button", { name: "Mark complete" }).first().click();
  await expect(preview.getByText("1 of 2 lessons").first()).toBeVisible();

  // The quiz is marked on the spot against the saved answers.
  const quizPreview = preview.getByRole("region", { name: "Spreadsheet check" });
  await quizPreview.getByLabel("#").check();
  await quizPreview.getByRole("button", { name: "Check answers" }).click();
  await expect(quizPreview.getByText("would not pass")).toBeVisible();
  await expect(quizPreview.getByText("Incorrect")).toBeVisible();
  await quizPreview.getByRole("button", { name: "Try again" }).click();
  await quizPreview.getByLabel("=").check();
  await quizPreview.getByRole("button", { name: "Check answers" }).click();
  await expect(quizPreview.getByText("You scored 100%")).toBeVisible();
  await expect(quizPreview.getByText("would pass")).toBeVisible();
  expect(completions).toBe(0);

  // Back to the editor reopens the same course.
  await preview.getByRole("link", { name: "Back to editor" }).click();
  await expect(preview).toHaveURL(/\/admin\/courses\?course=ac1$/);
  await expect(preview.getByLabel("Module title", { exact: true }).first()).toHaveValue("Spreadsheets");
});

test("course analytics show progress, where learners stop and the hardest questions", async ({ page }) => {
  await page.goto("/admin/courses");
  await page.getByRole("button", { name: /Data Basics/ }).click();
  await page.getByRole("link", { name: "Analytics" }).click();
  await expect(page).toHaveURL(/\/admin\/courses\/ac1\/analytics$/);
  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { level: 1, name: "Data Basics" })).toBeVisible();
  await expect(main.getByText("Enrolled learners", { exact: true })).toBeVisible();
  await expect(main.getByText("55.6%")).toBeVisible();
  await expect(main.getByText("5 of 9 who took it")).toBeVisible();

  const stops = main.getByRole("region", { name: "Where learners stop" });
  await expect(stops.getByRole("listitem").first()).toContainText("Cells and rows");
  await expect(stops.getByRole("listitem").nth(1)).toContainText("Biggest drop: 37.5 points below the lesson before");

  // Hardest question first, flagged.
  const quiz = main.getByRole("region", { name: "Quiz results" });
  await expect(quiz.getByRole("listitem").first()).toContainText("What does a cell hold?");
  await expect(quiz.getByRole("listitem").first()).toContainText("Most learners miss this");
  await expect(quiz.getByRole("listitem").nth(1)).not.toContainText("Most learners miss this");

  // Every weekly value is reachable without hovering: by keyboard focus and in the table view.
  const weeks = main.getByRole("region", { name: "New enrolments per week" });
  await expect(weeks.getByRole("img")).toHaveCount(8);
  await weeks.getByRole("img").nth(4).focus();
  await expect(weeks.getByText("6 enrolled", { exact: true })).toBeVisible();
  await weeks.getByText("Show as a table").click();
  await expect(weeks.getByRole("table").getByRole("row")).toHaveCount(9);

  await page.getByRole("link", { name: "Back to editor" }).click();
  await expect(page.getByLabel("Module title", { exact: true }).first()).toHaveValue("Spreadsheets");
});

test("staff review tutor answers learners found unhelpful or that had no course sources", async ({ page }) => {
  await page.goto("/admin");
  await page.getByRole("link", { name: /Tutor answers/ }).first().click();
  await expect(page.getByRole("heading", { level: 1, name: "Tutor answers" })).toBeVisible();
  await expect(page.getByText("9 of 12 ratings")).toBeVisible();
  await expect(page.getByText("75%")).toBeVisible();

  const answers = page.getByRole("region", { name: "Answers to check" });
  const filter = (name: string) => answers.getByRole("group", { name: "Show answers" }).getByRole("button", { name: new RegExp(`^${name}`) });
  await expect(filter("Not helpful")).toHaveAttribute("aria-pressed", "true");
  const first = answers.getByRole("article").first();
  await expect(first).toContainText("What does a cell hold?");
  await expect(first).toContainText("Didn't explain formulas");
  await first.getByText("Show the tutor's answer").click();
  await expect(first.getByText("or a formula")).toBeVisible();

  await filter("No course sources").click();
  await expect(answers.getByRole("article")).toHaveCount(1);
  await expect(answers.getByRole("article")).toContainText("How do pivot tables work?");
  await expect(answers.getByText("consider adding material on it")).toBeVisible();

  await filter("Helpful").click();
  await expect(answers.getByRole("article")).toContainText("Asked across all courses");
});
