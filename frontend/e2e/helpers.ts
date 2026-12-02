import { expect, test as base, type Page } from "@playwright/test";

export const test = base.extend({
  page: async ({ page, request }, use) => {
    await request.post("http://localhost:54321/__reset");
    page.on("dialog", (dialog) => dialog.accept()); // confirm() prompts: say yes
    await use(page);
  },
});
export { expect };

export async function logIn(page: Page, who: "learner" | "admin" | "mentor", startAt = "/login") {
  await page.goto(startAt);
  await page.getByLabel("Email").fill(`${who}@example.org`);
  await page.getByLabel("Password", { exact: true }).fill("password123");
  await page.getByRole("button", { name: "Log in" }).click();
}
