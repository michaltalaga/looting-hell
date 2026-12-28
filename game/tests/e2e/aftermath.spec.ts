import type { Page } from "@playwright/test";
import { KIT_LAYOUT, band, chooseMission, learnAll, lineUp } from "./campPage.ts";
import { expect, test } from "./fixtures.ts";
import { WHOLE } from "./inSight.ts";
import { isSave, startGame } from "./newGame.ts";

// What is told after a battle: the fates of those who fell, the loot, what everybody learnt. With the tests' seed, the first quick battle fells three of the six who go: the leader dies, two are laid up.

const LEADER = "Mother Geertruy";
/** How long the last fate, the loot and what everybody learnt may take to be told. */
const TO_ITS_END = { timeout: 15_000 };
const PHONE = { width: 390, height: 844 };
// Pictures of the fighters are left out: taken in 3D, they differ from one machine to another.
test.use({ draws3d: false });

const afterBattle = (page: Page) => page.getByTestId("after-battle");
/** What stands for a fallen fighter on the screen after the battle: clicked to learn their fate. */
const fallen = (page: Page, name: string) => afterBattle(page).locator(".fate-tag").filter({ hasText: name });
const total = (page: Page) => page.getByTestId("aftermath-total");
const speed = (page: Page, name: "Normal" | "Faster") => afterBattle(page).getByRole("group", { name: "Speed" }).getByRole("button", { name });

test.beforeEach(async ({ page }) => {
  await startGame(page);
  await chooseMission(page, "Plunder the sunken farm");
  await page.getByRole("button", { name: "Quick battle" }).click();
});

test("everybody who fought is shown after the battle, each fallen fighter's fate once it is asked for, and then what the battle brought", async ({ page }) => {
  const screen = afterBattle(page);
  await expect(screen).toHaveAttribute("data-phase", "choosing");
  await expect(screen.locator("[data-fighter]")).toHaveCount(6);
  await expect(screen.locator(".fate-tag")).toHaveCount(3);
  await expect(screen.locator("[data-fate]")).toHaveCount(0);
  await expect(screen).not.toContainText("Dead");
  await expect(total(page)).toBeHidden();
  // Whoever wanted it done waits there too, and says nothing yet of paying.
  const client = screen.getByTestId("client");
  await expect(client).toHaveAccessibleName(/Grete Huber/);
  const waiting = await client.innerText();
  await expect(page).toHaveScreenshot("after-battle.png", KIT_LAYOUT);

  await fallen(page, "Neel Ladle").click();
  await expect(screen).toHaveAttribute("data-phase", "awaiting");
  await expect(fallen(page, "Neel Ladle")).toHaveAttribute("data-fate", "wounded");
  await expect(fallen(page, "Neel Ladle")).toContainText("Misses 2 missions");
  await expect(screen.locator("[data-fate]")).toHaveCount(1);

  await expect(screen).toHaveAttribute("data-phase", "choosing");
  await fallen(page, LEADER).click();
  await expect(fallen(page, LEADER)).toHaveAttribute("data-fate", "dead");
  await expect(page.getByTestId("succession")).toHaveCount(0);
  await expect(screen).toHaveAttribute("data-phase", "choosing");
  await screen.locator(".fate-tag:not([data-fate])").click();
  await expect(screen).toHaveAttribute("data-phase", "known", TO_ITS_END);

  await expect(client).not.toHaveText(waiting);
  await expect(page.getByTestId("succession")).toContainText("Old Trui takes over as Matriarch");
  await expect(total(page)).toHaveText(/^[1-9]\d*$/);
  // The one number beside the sign of gold, and no word of what it is.
  await expect(page.getByTestId("takings")).toHaveText(/^\d+$/);
  await expect(screen.locator(".growth.learnt")).toHaveCount(5);
  await page.mouse.move(0, 0);
  await expect(page).toHaveScreenshot("after-battle-known.png", KIT_LAYOUT);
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
  await expect(band(page).filter({ hasText: "Old Trui" })).toContainText("Matriarch");
  await page.reload();
  await expect(band(page)).toHaveCount(5);

  await chooseMission(page);
  await expect(lineUp(page).filter({ hasText: LEADER })).toHaveCount(0);
  await expect(lineUp(page).filter({ hasText: "Neel Ladle" })).toBeDisabled();
  await expect(lineUp(page).filter({ hasText: "Neel Ladle" })).toContainText("Misses 2 missions");
  await expect(lineUp(page).filter({ hasText: "Old Trui" })).toContainText("Matriarch");
  await expect(lineUp(page).filter({ hasText: "Old Trui" })).toBeEnabled();
});

test("all that is told fits a phone's screen", async ({ page }) => {
  await page.setViewportSize(PHONE);
  await learnAll(page);
  await page.mouse.move(0, 0);
  await expect(page).toHaveScreenshot("after-battle-known-phone.png", KIT_LAYOUT);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
