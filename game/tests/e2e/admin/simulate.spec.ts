import type { Page } from "@playwright/test";
import { expect, test } from "../fixtures.ts";
import { layoutOnly } from "../screenshots.ts";
import { ADMIN_URL } from "./adminContent.ts";

/** Battles by the game's own rules are fought in this test, few enough for a slow machine. */
const FEW = "/simulate.html?times=4";
const FOUGHT = { timeout: 90_000 };
/** A laptop's window, and a low one. */
const WINDOWS = [{ width: 1366, height: 633 }, { width: 1536, height: 730 }];

test.use({ baseURL: ADMIN_URL });
test.setTimeout(240_000);

const overflow = (page: Page) => page.evaluate(() => Math.max(document.documentElement.scrollHeight - innerHeight, document.documentElement.scrollWidth - innerWidth, 0));
const won = (page: Page) => page.getByRole("region", { name: "Won" });

test("the editor leads to the page that has a mission fought by whoever is picked, over and over, and tells how it went", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Simulate a mission" })).toHaveAttribute("href", "simulate.html");
  await page.goto(FEW);
  await page.getByRole("button", { name: "Rob the toll-gate" }).click();
  await page.getByRole("button", { name: "One Brute more" }).click();
  await page.getByRole("button", { name: "One Brute more" }).click();
  await page.getByRole("button", { name: "One Thief fewer" }).click();
  await page.getByRole("combobox", { name: "Level of all of them" }).selectOption("Level 2");
  await expect(page.getByText("4 of them")).toBeVisible();
  await page.getByRole("button", { name: "Fight" }).click();
  await expect(page.getByRole("progressbar")).toBeVisible();
  await expect(won(page)).toContainText("%", FOUGHT);
  await expect(page.getByText("Matriarch, 2 × Brute, Sharpshooter; level 2, 4 times")).toBeVisible();

  // The same mission again with fewer: how it went before stands beside it.
  await page.getByRole("button", { name: "One Brute fewer" }).click();
  await page.getByRole("button", { name: "Fight" }).click();
  await expect(page.getByText("Matriarch, Brute, Sharpshooter; level 2, 4 times")).toBeVisible(FOUGHT);
  for (const size of WINDOWS) {
    await page.setViewportSize(size);
    for (const tab of ["How many fall", "Gold", "Who falls"]) {
      await page.getByRole("tab", { name: tab, exact: true }).click();
      expect(await overflow(page), `${tab} at ${size.width} by ${size.height}`).toBe(0);
    }
  }

  // What fights come to changes with the game, so only where things stand is compared.
  await expect(page).toHaveScreenshot("simulate.png", layoutOnly("textHidden.css"));

  // Back from the editor, all is as it was left.
  await page.goto(FEW);
  await expect(page.getByRole("button", { name: "Rob the toll-gate" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("status", { name: "Brute going" })).toHaveText("1");
});
