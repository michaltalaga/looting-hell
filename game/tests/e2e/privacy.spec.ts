import { expect, test } from "./fixtures.ts";
import { layoutOnly } from "./screenshots.ts";

/** Its words are checked by the test itself. */
const LAYOUT_ONLY = layoutOnly("textHidden.css");

test("the privacy page says how to delete an account and whom to write to, and leads to the account page", async ({ page }) => {
  await page.goto("/privacy");
  await expect(page.getByRole("heading", { name: "Deleting your account" })).toBeVisible();
  await expect(page.getByRole("link", { name: "contact@lootinghell.com" })).toHaveAttribute("href", "mailto:contact@lootinghell.com");
  await expect(page).toHaveScreenshot("privacy.png", { ...LAYOUT_ONLY, fullPage: true });

  await page.getByRole("link", { name: "account", exact: true }).click();

  await expect(page).toHaveURL(/\/account$/);
  await expect(page.getByRole("link", { name: "Sign in with Test" })).toBeVisible();
});
