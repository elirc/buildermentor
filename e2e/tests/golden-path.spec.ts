import { expect, test } from "@playwright/test";

const email = `e2e-${Date.now()}@test.local`;

test.describe.serial("golden path", () => {
  test("register → dashboard renders taxonomy", async ({ page }) => {
    await page.goto("/register");
    await page.getByPlaceholder("Display name").fill("E2E User");
    await page.getByPlaceholder("Email").fill(email);
    await page.getByPlaceholder("Password (min 8 chars)").fill("password123");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.getByText("Mastery map")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText("System Design")).toBeVisible();

    const errors: string[] = [];
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await page.waitForTimeout(1000);
    expect(errors).toEqual([]);
  });

  test("upload source → reaches ready", async ({ page }) => {
    await page.goto("/login");
    await page.getByPlaceholder("Email").fill(email);
    await page.getByPlaceholder("Password").fill("password123");
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.goto("/library");
    const input = page.locator('input[type="file"]');
    await input.setInputFiles("../fixtures/replication-notes.md");
    await expect(page.getByText("replication-notes")).toBeVisible({ timeout: 10_000 });
    await expect(page.locator(".chip", { hasText: "ready" }).first()).toBeVisible({
      timeout: 120_000,
    });
  });

  test("start session → answer an MCQ → summary", async ({ page }) => {
    await page.goto("/login");
    await page.getByPlaceholder("Email").fill(email);
    await page.getByPlaceholder("Password").fill("password123");
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.getByRole("button", { name: /Start session/ }).click();
    await page.waitForURL(/\/study\//, { timeout: 30_000 });

    for (let i = 0; i < 20; i++) {
      if (page.url().includes("/summary")) break;
      const option = page.locator("button", { hasText: /^1\./ }).first();
      if (await option.isVisible().catch(() => false)) {
        await option.click();
        await page.getByRole("button", { name: /Submit/ }).click();
        await page.getByRole("button", { name: /Next/ }).click({ timeout: 20_000 });
      } else {
        // non-MCQ item: end early via the escape hatch
        await page.getByText("End session early").click();
        break;
      }
    }
    await page.waitForURL(/\/summary/, { timeout: 30_000 });
    await expect(page.getByText("Session complete")).toBeVisible();
  });
});
