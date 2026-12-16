import { expect, test } from "./fixtures.ts";

/** CI's newer Chromium draws text edges slightly differently from a cloud session's (docs/memory.md); a moved or missing element still fails. */
const TEXT_TOLERANT = { threshold: 0.6 };

test("the privacy page says how to delete an account, and leads to the account page to do it", async ({ page }) => {
  await page.goto("/privacy");
  await expect(page.getByRole("heading", { name: "Deleting your account" })).toBeVisible();
  await expect(page).toHaveScreenshot("privacy.png", { ...TEXT_TOLERANT, fullPage: true });

  await page.getByRole("link", { name: "account", exact: true }).click();

  await expect(page).toHaveURL(/\/account$/);
  await expect(page.getByRole("link", { name: "Sign in with Test" })).toBeVisible();
});
