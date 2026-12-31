import type { Page } from "@playwright/test";
import { KIT_LAYOUT, band, brought, chooseMission, funds, learnAll, lineUp } from "./campPage.ts";
import { LEADER_FALLS } from "./dice.ts";
import { expect, test } from "./fixtures.ts";
import { WHOLE } from "./inSight.ts";
import { isSave, startGame } from "./newGame.ts";

// What is told after a battle: the fates of those who fell, what everybody learnt and, in a line, what the battle brought. By dice of their own, the first quick battle fells three of the six who go: the leader dies, two are laid up.

const { leader: LEADER, heir: HEIR, laidUp: [WOUNDED] } = LEADER_FALLS;
/** How long the last fate and what everybody learnt may take to be told. */
const TO_ITS_END = { timeout: 15_000 };
const PHONE = { width: 390, height: 844 };
// Pictures of the fighters are left out: taken in 3D, they differ from one machine to another.
test.use({ draws3d: false });

const afterBattle = (page: Page) => page.getByTestId("after-battle");
/** What stands for a fallen fighter on the screen after the battle: clicked to learn their fate. */
const fallen = (page: Page, name: string) => afterBattle(page).locator(".fate-tag").filter({ hasText: name });
const speed = (page: Page, name: "Normal" | "Faster") => afterBattle(page).getByRole("group", { name: "Speed" }).getByRole("button", { name });

test.beforeEach(async ({ page }) => {
  await startGame(page, "Mad Meg's mob", LEADER_FALLS.seed);
  await chooseMission(page, "Plunder the sunken farm");
  await page.getByRole("button", { name: "Quick battle" }).click();
});

test("everybody who fought is shown after the battle, each fallen fighter's fate once it is asked for, and what the battle brought in a line", async ({ page }) => {
  const screen = afterBattle(page);
  await expect(screen).toHaveAttribute("data-phase", "choosing");
  await expect(screen.locator("[data-fighter]")).toHaveCount(6);
  await expect(screen.locator(".fate-tag")).toHaveCount(3);
  await expect(screen.locator("[data-fate]")).toHaveCount(0);
  await expect(screen).not.toContainText("Dead");
  // It is theirs already: what it was is on the mission's sheet, and all the gold in the coffer.
  await expect(brought(page)).toHaveText(/^Brought home: .*\d gold( in all)?$/);
  const coffer = await funds(page).innerText();
  await expect(page).toHaveScreenshot("after-battle.png", KIT_LAYOUT);

  await fallen(page, WOUNDED.name).click();
  await expect(screen).toHaveAttribute("data-phase", "awaiting");
  await expect(fallen(page, WOUNDED.name)).toHaveAttribute("data-fate", "wounded");
  await expect(fallen(page, WOUNDED.name)).toContainText(WOUNDED.told);
  await expect(screen.locator("[data-fate]")).toHaveCount(1);

  await expect(screen).toHaveAttribute("data-phase", "choosing");
  await fallen(page, LEADER).click();
  await expect(fallen(page, LEADER)).toHaveAttribute("data-fate", "dead");
  await expect(page.getByTestId("succession")).toHaveCount(0);
  await expect(screen).toHaveAttribute("data-phase", "choosing");
  await screen.locator(".fate-tag:not([data-fate])").click();
  await expect(screen).toHaveAttribute("data-phase", "known", TO_ITS_END);

  await expect(page.getByTestId("succession")).toContainText(`${HEIR} takes over as Matriarch`);
  await expect(funds(page)).toHaveText(coffer);
  await expect(screen.locator(".growth.learnt")).toHaveCount(5);
  await page.mouse.move(0, 0);
  await expect(page).toHaveScreenshot("after-battle-known.png", KIT_LAYOUT);
});

test("the details of all that was told open in the middle of the screen, large, until Escape", async ({ page }) => {
  const screen = await learnAll(page);
  await page.mouse.move(0, 0);
  await screen.getByRole("button", { name: "Details" }).click();
  const report = page.getByTestId("battle-details").locator(".large-sheet");
  await expect(report).toBeInViewport(WHOLE);
  await expect(report).toContainText("Upkeep for this mission");
  // In the middle, and nothing in it in small letters (Michal, 2026-12-27).
  const [box, window_] = [(await report.boundingBox())!, page.viewportSize()!];
  expect(Math.abs(box.x + box.width / 2 - window_.width / 2)).toBeLessThan(2);
  expect(await report.evaluate((sheet) => Math.min(...[...sheet.querySelectorAll("p, span, h3")].filter(({ textContent }) => textContent).map((each) => Number.parseFloat(getComputedStyle(each).fontSize))))).toBeGreaterThanOrEqual(18);
  await expect(page).toHaveScreenshot("after-battle-details.png", KIT_LAYOUT);
  await page.keyboard.press("Escape");
  await expect(report).toHaveCount(0);
  await expect(screen.getByRole("button", { name: "Details" })).toBeFocused();
});

test("once all is known a click on anybody opens the camp's card of them, and one beside everybody puts it away", async ({ page }) => {
  await learnAll(page);
  const screen = afterBattle(page);
  const card = screen.locator("[data-fighter-card]");
  await expect(card).toHaveCount(0);
  await fallen(page, LEADER).click();
  await expect(card).toContainText(LEADER);
  await expect(card).toContainText("Dead");
  const survivor = screen.locator(".name-tag").first();
  await survivor.click();
  await expect(card).toHaveCount(1);
  await expect(card).toHaveAttribute("data-fighter-card", (await survivor.getAttribute("data-fighter")) ?? "");
  await expect(card.getByRole("heading")).toHaveText((await survivor.getAttribute("aria-label")) ?? "");
  // Nothing can be done about anybody here: that waits for the camp.
  await expect(card.getByRole("button")).toHaveCount(0);
  await screen.getByRole("button", { name: "Close" }).click();
  await expect(card).toHaveCount(0);
  await survivor.click();
  await expect(card).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(card).toHaveCount(0);
});

test("a player who won't wait has it told faster, after every battle to come, goes back to the normal speed, or skips to the end", async ({ page }) => {
  const screen = afterBattle(page);
  await expect(screen).toHaveAttribute("data-phase", "choosing");
  // Both speeds stand side by side, and the one that is on is lit: he couldn't tell whether there was a way back from the faster one (Michal, 2026-12-27).
  await expect(speed(page, "Normal")).toHaveAttribute("aria-pressed", "true");
  await speed(page, "Faster").click();
  await expect(speed(page, "Normal")).toHaveAttribute("aria-pressed", "false");
  await speed(page, "Normal").click();
  await expect(speed(page, "Normal")).toHaveAttribute("aria-pressed", "true");
  await expect(speed(page, "Faster")).toHaveAttribute("aria-pressed", "false");
  await speed(page, "Faster").click();
  await screen.getByRole("button", { name: "Skip" }).click();
  await expect(screen).toHaveAttribute("data-phase", "known");
  await expect(screen.locator("[data-fate]")).toHaveCount(3);
  await expect(screen.getByRole("button", { name: "Skip" })).toHaveCount(0);

  await page.getByRole("button", { name: "Back to camp" }).click();
  await chooseMission(page);
  await page.getByRole("button", { name: "Quick battle" }).click();
  await expect(speed(page, "Faster")).toHaveAttribute("aria-pressed", "true");
});

test("the dead are gone for good, the wounded miss the next mission, and the band goes on under a new leader", async ({ page }) => {
  await learnAll(page);
  await expect(afterBattle(page)).toContainText("3 of 6 fell");
  await expect(fallen(page, LEADER)).toHaveAttribute("data-fate", "dead");

  const saved = page.waitForResponse(isSave);
  await page.getByRole("button", { name: "Back to camp" }).click();
  await saved;
  await expect(band(page)).toHaveCount(5);
  await expect(page.getByTestId("camp-screen")).not.toContainText(LEADER);
  await expect(band(page).filter({ hasText: HEIR })).toContainText("Matriarch");
  await page.reload();
  await expect(band(page)).toHaveCount(5);

  await chooseMission(page);
  await expect(lineUp(page).filter({ hasText: LEADER })).toHaveCount(0);
  await expect(lineUp(page).filter({ hasText: WOUNDED.name })).toBeDisabled();
  await expect(lineUp(page).filter({ hasText: WOUNDED.name })).toContainText(WOUNDED.told);
  await expect(lineUp(page).filter({ hasText: HEIR })).toContainText("Matriarch");
  await expect(lineUp(page).filter({ hasText: HEIR })).toBeEnabled();
});

test("all that is told fits a phone's screen", async ({ page }) => {
  await page.setViewportSize(PHONE);
  await learnAll(page);
  await page.mouse.move(0, 0);
  await expect(page).toHaveScreenshot("after-battle-known-phone.png", KIT_LAYOUT);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
