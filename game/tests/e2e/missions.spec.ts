import type { Page } from "@playwright/test";
import { KIT_LAYOUT, building, funds, learnFates, lineUp, missions, takeMission } from "./campPage.ts";
import { expect, test } from "./fixtures.ts";
import { startGame } from "./newGame.ts";

// Picking a mission off the board, and who goes on it.
test.use({ draws3d: false });

const PHONE = { width: 390, height: 780 };

const cost = (page: Page) => page.getByTestId("mission-cost");
const left = (page: Page) => page.getByTestId("mission-kept");
const fitsAcross = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

test.beforeEach(async ({ page }) => {
  await startGame(page);
});

test("each mission is a parchment on the board, with its picture, its prize and rough word of its guards, whom a watchtower counts", async ({ page }) => {
  const toll = (await missions(page)).locator('[data-mission="toll-gate"]');
  await expect(page.locator("[data-mission]")).toHaveCount(4);
  for (const picture of await page.locator("[data-mission] img").all()) expect(await picture.evaluate((image: HTMLImageElement) => image.decode().then(() => image.naturalWidth))).toBeGreaterThan(0);
  await expect(page.locator("[data-mission] img")).toHaveCount(4);
  await expect(toll).toContainText("100–160 gold");
  await expect(toll).toContainText("Toll-imps, a handful");
  await expect(toll).toContainText("Rough word");
  await expect(page).toHaveScreenshot("missions.png", KIT_LAYOUT);

  await page.getByRole("button", { name: "Back to camp" }).click();
  await (await building(page, "bell-of-alarms")).getByRole("button", { name: /Build/ }).click();
  await expect(funds(page)).toContainText("300 gold");
  await missions(page);
  await expect(toll).toContainText("Scouted");
  await expect(toll).toContainText("3 × Imp");
});

test("a click anywhere on a parchment takes it down, and another can be taken instead", async ({ page }) => {
  await (await missions(page)).locator('[data-mission="toll-gate"]').click({ position: { x: 60, y: 60 } });
  await expect(page.getByTestId("muster-mission")).toContainText("Rob the toll-gate");
  await page.getByRole("button", { name: "Other missions" }).click();
  await takeMission(page, "Strip the burning chapel");
  await expect(page.getByTestId("muster-mission")).toContainText("Strip the burning chapel");
});

test("clicking who goes grows the bill, and nobody goes until picked", async ({ page }) => {
  await takeMission(page, "Rob the toll-gate");
  const quick = page.getByRole("button", { name: "Quick battle" });
  await expect(quick).toBeDisabled();
  await expect(quick).toHaveAttribute("title", "Choose at least one fighter.");
  await expect(page.getByRole("button", { name: "Start the mission" })).toBeDisabled();
  await expect(cost(page)).toHaveText("30 gold");
  await expect(left(page)).toHaveText("70 to 130 gold");

  const hag = lineUp(page).filter({ hasText: "Old Trui" });
  await expect(hag).toContainText("+12 gold");
  await hag.click();
  await expect(hag).toHaveAttribute("aria-pressed", "true");
  await expect(cost(page)).toHaveText("42 gold");
  await expect(left(page)).toHaveText("58 to 118 gold");
  await expect(quick).toBeEnabled();
  await lineUp(page).filter({ hasText: "Fat Mayken" }).click();
  await expect(cost(page)).toHaveText("54 gold");
  await expect(page).toHaveScreenshot("team.png", KIT_LAYOUT);

  await hag.click();
  await expect(hag).toHaveAttribute("aria-pressed", "false");
  await expect(cost(page)).toHaveText("42 gold");
});

test("the wounded stay behind, and the rest of the last team is picked again", async ({ page }) => {
  await takeMission(page, "Break into the counting house");
  for (const fighter of await lineUp(page).all()) await fighter.click();
  await page.getByRole("button", { name: "Quick battle" }).click();
  await learnFates(page);
  await page.getByRole("button", { name: "Back to camp" }).click();
  await takeMission(page);
  const wounded = lineUp(page).filter({ hasText: /Misses \d+ mission/ });
  expect(await wounded.count()).toBeGreaterThan(0);
  for (const fighter of await wounded.all()) {
    await expect(fighter).toBeDisabled();
    await expect(fighter).toHaveAttribute("aria-pressed", "false");
  }
  for (const fighter of await lineUp(page).and(page.locator(":enabled")).all()) await expect(fighter).toHaveAttribute("aria-pressed", "true");
});

test("on a phone the board and the line-up fit the screen, with the bill in sight as fighters are picked", async ({ page }) => {
  await page.setViewportSize(PHONE);
  await missions(page);
  expect(await fitsAcross(page)).toBe(true);
  await takeMission(page);
  await lineUp(page).last().click();
  await expect(cost(page)).toBeInViewport();
  await expect(page.getByRole("button", { name: "Start the mission" })).toBeInViewport();
  expect(await fitsAcross(page)).toBe(true);
});
