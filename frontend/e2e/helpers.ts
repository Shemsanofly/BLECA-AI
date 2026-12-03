import { expect, test as base, type Page } from "@playwright/test";

export const test = base.extend({
  page: async ({ page, request }, use) => {
    await request.post("http://localhost:54321/__reset");
    page.on("dialog", (dialog) => dialog.accept()); // native confirm() (unsaved-changes guard): say yes
    // Every test also checks the Content-Security-Policy never blocks anything the app needs.
    const blocked: string[] = [];
    page.on("console", (msg) => { if (/Content Security Policy/i.test(msg.text())) blocked.push(msg.text()); });
    await use(page);
    expect(blocked, "Content-Security-Policy blocked something").toEqual([]);
  },
});
export { expect };

export async function logIn(page: Page, who: "learner" | "admin" | "mentor", startAt = "/login") {
  await page.goto(startAt);
  await page.getByLabel("Email").fill(`${who}@example.org`);
  await page.getByLabel("Password", { exact: true }).fill("password123");
  await page.getByRole("button", { name: "Log in" }).click();
}

/** Accept the app's own confirmation dialog (components/confirm.tsx). */
export async function confirmInApp(page: Page) {
  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button").last().click();
  await expect(dialog).toBeHidden();
}
