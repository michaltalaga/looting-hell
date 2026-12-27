import { fileURLToPath } from "node:url";
import type { Page } from "@playwright/test";
import { TEST_PLAYER } from "./fakeSignInProvider.ts";
import { expect, test } from "./fixtures.ts";
import { expectOwnFonts } from "./ownFonts.ts";

const STYLES = ["woodcut", "manuscript", "molten", "painting", "cartoon", "emblem"];
/** Layout only (see the style sheet); at 0.6 the edges that CI's Chromium draws differently pass, a moved menu doesn't. */
const LAYOUT_ONLY = { threshold: 0.6, stylePath: fileURLToPath(new URL("titleLayout.css", import.meta.url)) };
const PHONE = { width: 390, height: 844 };
/** The release's number and its day, such as "v0.1.9 · 25 Dec 2026". */
const RELEASE = /^v\d+\.\d+\.\d+ · \d{1,2} [A-Z][a-z]+ \d{4}$/;
/** How near to the corner the release stands, in pixels. */
const CORNER = 20;

const screen = (page: Page) => page.getByTestId("title-screen");
const entry = (page: Page, name: RegExp) => page.getByRole("menuitem", { name });

/** Opens the title screen, whose menu then opens by itself. */
async function openMenu(page: Page, address = "/?seed=3") {
  await page.goto(address);
  await expect(entry(page, /Campaign/)).toBeVisible();
}

test.describe("with less motion, so each screen is still", () => {
  test.use({ reducedMotion: "reduce" });

  test("the game opens on its title screen, and its menu opens by itself", async ({ page }) => {
    await page.goto("/?seed=3");
    await expect(page).toHaveTitle(/Looting Hell/);
    await expect(page.getByRole("menuitem")).toHaveText(["Campaign", "Options", "Sign in", /^Title screen/]);
  });

  for (const style of STYLES) {
    test(`the ${style} screen is written in the game's own fonts`, async ({ page }) => {
      await openMenu(page, `/?seed=3&style=${style}`);
      await expectOwnFonts(page, style);
    });

    test(`the ${style} screen says in its bottom right corner which release the game is, clear of the menu`, async ({ page }) => {
      await openMenu(page, `/?seed=3&style=${style}`);
      const release = page.getByText(RELEASE);
      for (const size of [{ width: 1280, height: 800 }, { width: 1366, height: 633 }, PHONE, { width: PHONE.height, height: PHONE.width }]) {
        await page.setViewportSize(size);
        const box = (await release.boundingBox()) ?? { x: 0, y: 0, width: 0, height: 0 };
        expect(size.width - (box.x + box.width), "from the right").toBeLessThan(CORNER);
        expect(size.height - (box.y + box.height), "from the bottom").toBeLessThan(CORNER);
        for (const item of await page.getByRole("menuitem").all()) {
          const { x, y, width, height } = (await item.boundingBox()) ?? box;
          expect(x + width <= box.x || y + height <= box.y, `${await item.textContent()} clear of it at ${size.width} by ${size.height}`).toBe(true);
        }
      }
    });
  }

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
    await openMenu(page, "/?seed=3&style=cartoon");
    await entry(page, /Title screen/).click();
    await expect(screen(page)).toHaveAttribute("data-style", "emblem");
    await expect(entry(page, /Title screen/)).toContainText("Emblem");
  });

  test("Campaign opens the player's games, which lead back to the main menu", async ({ page }) => {
    await openMenu(page);
    await entry(page, /Campaign/).click();
    // Cloudflare serves games.html at /games.
    await expect(page).toHaveURL(/\/games/);
    await expect(page.getByTestId("games-list")).toBeVisible();
    await page.getByRole("button", { name: "Main menu" }).click();
    await expect(screen(page)).toBeVisible();
  });

  test("Sign in opens the account page, and signing in leads back to the menu, which offers the account instead", async ({ page }) => {
    await openMenu(page);
    await entry(page, /Sign in$/).click();
    await expect(page).toHaveURL(/\/account$/);
    await page.getByRole("link", { name: "Sign in with Test" }).click();
    await page.getByRole("link", { name: `Sign in as ${TEST_PLAYER.name}` }).click();
    await expect(page).toHaveURL("/");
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

test("the menu opens once the opening has played", async ({ page }) => {
  await page.goto("/?seed=3&style=cartoon");
  await expect(screen(page)).toHaveAttribute("data-stage", "intro");
  await expect(page.getByRole("menuitem")).toHaveCount(0);
  await expect(entry(page, /Campaign/)).toBeVisible();
  await expect(screen(page)).not.toHaveClass(/is-skipped/);
});

test("a key during the opening skips it to the menu", async ({ page }) => {
  await page.goto("/?seed=3&style=woodcut");
  await expect(screen(page)).toHaveAttribute("data-stage", "intro");
  await page.keyboard.press("x");
  await expect(screen(page)).toHaveAttribute("data-stage", "menu");
  await expect(screen(page)).toHaveClass(/is-skipped/);
});

test("a tap during the opening skips it on a touch screen, and chooses nothing", async ({ browser }) => {
  const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport: PHONE });
  const page = await context.newPage();
  await page.goto("/?seed=3&style=emblem");
  await expect(screen(page)).toHaveAttribute("data-stage", "intro");
  await screen(page).tap();
  await expect(screen(page)).toHaveClass(/is-skipped/);
  await expect(entry(page, /Campaign/)).toBeVisible();
  await expect(page).toHaveURL(/style=emblem/);
  await context.close();
});
