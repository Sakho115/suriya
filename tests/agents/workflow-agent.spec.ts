import { test, expect } from "@playwright/test";

test.describe("Marketplace workflow agent", () => {
  test("signup and login screens expose accessible form controls", async ({
    page,
  }) => {
    await page.goto("/signup");
    await expect(page.locator("form").first()).toBeVisible();
    await expect(page.locator('input[type="email"]').first()).toBeVisible();
    await expect(page.locator('input[type="password"]').first()).toBeVisible();

    await page.goto("/login");
    await expect(page.locator("form").first()).toBeVisible();
    await expect(page.locator('input[type="email"]').first()).toBeVisible();
    await expect(page.locator('input[type="password"]').first()).toBeVisible();
  });

  test("project browse page exposes filters, entry points, and sample detail links", async ({
    page,
  }) => {
    await page.goto("/projects");
    await expect(
      page.getByRole("link", { name: /post a project/i })
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: /join as a developer/i })
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: /browse student builders/i })
    ).toBeVisible();

    await page
      .getByPlaceholder(/try flutter, python, ui design/i)
      .fill("AI Attendance");
    await expect(page.getByText(/1 project found/i)).toBeVisible();
    await page.getByRole("link", { name: /view project/i }).first().click();
    await expect(page).toHaveURL(/\/projects\/demo-1$/);
    await expect(
      page.getByRole("heading", { name: /ai attendance dashboard/i })
    ).toBeVisible();
  });

  test("developer directory filters builders and opens public portfolio", async ({
    page,
  }) => {
    await page.goto("/developers");
    await expect(
      page.getByRole("heading", { name: /find verified campus builders/i })
    ).toBeVisible();
    await page
      .getByPlaceholder(/try next\.js, flutter, nit, ai/i)
      .fill("Flutter");
    await expect(page.getByText(/rohan kulkarni/i)).toBeVisible();
    await page.getByRole("link", { name: /view portfolio/i }).first().click();
    await expect(page).toHaveURL(/\/developers\/demo-dev-/);
  });

  test("post-project form is present and submit action is labelled", async ({
    page,
  }) => {
    await page.goto("/post-project");
    await expect(page.locator("form").first()).toBeVisible();
    await expect(
      page.getByRole("button", { name: /publish project/i })
    ).toBeVisible();
  });

  test("verification and notifications pages require authentication", async ({
    page,
  }) => {
    await page.goto("/verification");
    await expect(page).toHaveURL(/\/login(?:\?.*)?$/);
    await expect(
      page.getByRole("heading", { name: /back to building/i })
    ).toBeVisible();

    await page.goto("/notifications");
    await expect(page).toHaveURL(/\/login(?:\?.*)?$/);
    await expect(
      page.getByRole("heading", { name: /back to building/i })
    ).toBeVisible();
  });
});
