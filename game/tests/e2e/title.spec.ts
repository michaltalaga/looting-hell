import { fileURLToPath } from "node:url";
import type { Page } from "@playwright/test";
import { TEST_PLAYER } from "./fakeSignInProvider.ts";
import { expect, test } from "./fixtures.ts";

const STYLES = ["woodcut", "manuscript", "molten", "painting", "cartoon", "emblem"];
/** Layout only (see the style sheet); at 0.6 the edges that CI's Chromium draws differently pass, a moved menu doesn't. */
const LAYOUT_ONLY = { threshold: 0.6, stylePath: fileURLToPath(new URL("titleLayout.css", import.meta.url)) };
const PHONE = { width: 390, height: 844 };

const screen = (page: Page) => page.getByTestId("title-screen");
const entry = (page: Page, name: RegExp) => page.getByRole("menuitem", { name });

/** Opens the title screen and its menu, the way a player does: wait for the prompt, press a key. */
async function openMenu(page: Page, address = "/?seed=3") {
  await page.goto(address);
  await expect(page.getByText("Press any key")).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(entry(page, /Campaign/)).toBeVisible();
}

test.describe("with less motion, so each screen is still", () => {
  test.use({ reducedMotion: "reduce" });

  test("the game opens on its title screen, and a key opens its menu", async ({ page }) => {
    await page.goto("/?seed=3");
    await expect(page).toHaveTitle(/Looting Hell/);
    await expect(screen(page)).toHaveAttribute("data-stage", "ready");
    await expect(page.getByRole("menuitem")).toHaveCount(0);
    await page.keyboard.press("x");
    await expect(page.getByRole("menuitem")).toHaveText(["Campaign", "Skirmish", "Sign in", /^Title screen/]);
    await page.keyboard.press("Escape");
    await expect(page.getByText("Press any key")).toBeVisible();
  });

  test("Title screen turns through all six screens, and the game remembers the one picked", async ({ page }) => {
    await openMenu(page);
    const seen = [await screen(page).getAttribute("data-style")];
    await page.keyboard.press("ArrowUp");
    await expect(entry(page, /Title screen/)).toHaveAttribute("aria-current", "true");
    for (let i = 0; i < STYLES.length; i++) {
      // A key during a screen's opening skips it, so wait for the menu as a player would.
      await expect(screen(page)).toHaveAttribute("data-stage", "menu");
      await page.keyboard.press("Enter");
      await expect(screen(page)).not.toHaveAttribute("data-style", seen.at(-1) ?? "");
      seen.push(await screen(page).getAttribute("data-style"));
    }
    expect(new Set(seen).size).toBe(STYLES.length);
    expect(seen.at(-1), "wraps round to the first").toBe(seen[0]);

    await expect(screen(page)).toHaveAttribute("data-stage", "menu");
    await page.keyboard.press("ArrowRight");
    const picked = await screen(page).getAttribute("data-style");
    await expect(entry(page, /Title screen/)).toHaveAttribute("aria-current", "true");
    await page.reload();
    await expect(screen(page)).toHaveAttribute("data-style", picked ?? "");
  });

  test("the menu's entries can be clicked", async ({ page }) => {
    await page.goto("/?seed=3&style=cartoon");
    await screen(page).click();
    await entry(page, /Title screen/).click();
    await expect(screen(page)).toHaveAttribute("data-style", "emblem");
    await expect(entry(page, /Title screen/)).toContainText("Emblem");
  });

  test("Campaign opens the player's games, whose name leads back to the title screen", async ({ page }) => {
    await openMenu(page);
    await entry(page, /Campaign/).click();
    // Cloudflare serves games.html at /games.
    await expect(page).toHaveURL(/\/games/);
    await expect(page.getByTestId("games-list")).toBeVisible();
    await page.getByRole("link", { name: "Looting Hell" }).click();
    await expect(screen(page)).toBeVisible();
  });

  test("Skirmish opens the skirmish", async ({ page }) => {
    // The skirmish's 3D board is the battle tests' to check; here only the way there counts.
    await page.route(/\/battle/, (route) => route.fulfill({ contentType: "text/html", body: "<!doctype html><title>Skirmish</title>" }));
    await openMenu(page);
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/battle/);
  });

  test("Sign in opens the account page, and once signed in the menu offers the account instead", async ({ page }) => {
    await openMenu(page);
    await entry(page, /Sign in$/).click();
    await expect(page).toHaveURL(/\/account$/);
    await page.getByRole("link", { name: "Sign in with Test" }).click();
    await page.getByRole("link", { name: `Sign in as ${TEST_PLAYER.name}` }).click();
    await expect(page.getByText(TEST_PLAYER.name)).toBeVisible();

    await openMenu(page);
    await expect(entry(page, /Account$/)).toBeVisible();
    await expect(entry(page, /Sign in$/)).toHaveCount(0);
    await entry(page, /Account$/).click();
    await expect(page.getByText(TEST_PLAYER.name)).toBeVisible();
  });

  for (const style of STYLES) {
    test(`the ${style} screen's menu, on a desktop and a phone`, async ({ page }) => {
      await openMenu(page, `/?seed=3&style=${style}`);
      await page.evaluate(() => document.fonts.ready);
      await expect(page).toHaveScreenshot(`${style}-desktop.png`, LAYOUT_ONLY);
      await page.setViewportSize(PHONE);
      await expect(page).toHaveScreenshot(`${style}-phone.png`, LAYOUT_ONLY);
    });
  }
});

test("a key during the opening skips it to the prompt", async ({ page }) => {
  await page.goto("/?seed=3&style=woodcut");
  await expect(screen(page)).toHaveAttribute("data-stage", "intro");
  await page.keyboard.press("x");
  await expect(screen(page)).toHaveAttribute("data-stage", "ready");
  await expect(screen(page)).toHaveClass(/is-skipped/);
});

test("a tap opens the menu on a touch screen", async ({ browser }) => {
  const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport: PHONE });
  const page = await context.newPage();
  await page.goto("/?seed=3&style=emblem");
  await expect(page.getByText("Tap to begin")).toBeVisible();
  await screen(page).tap();
  await expect(entry(page, /Campaign/)).toBeVisible();
  await context.close();
});
