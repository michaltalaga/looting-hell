import type { Locator, Page } from "@playwright/test";
import { FOR_A_RELIC, KIT_LAYOUT, building, funds, learnAll, lineUp, missions, readMission, setOut, takeMission } from "./campPage.ts";
import { LEADER_FALLS } from "./dice.ts";
import { expectToFit } from "./fit.ts";
import { expect, test } from "./fixtures.ts";
import { WHOLE } from "./inSight.ts";
import { startGame } from "./newGame.ts";
import { chooseLook } from "./optionsTray.ts";
import { hasDone, hasPapers } from "./savedGame.ts";

// Picking a mission off the board, and who goes on it.
test.use({ draws3d: false });

/** A phone's window, less its browser's address bar. */
const PHONE = { width: 390, height: 700 };
/** The size of pixel art looked at: so many page pixels to an art pixel. */
const PIXEL = 2;

const cost = (page: Page) => page.getByTestId("mission-cost");
const left = (page: Page) => page.getByTestId("mission-kept");
/** Whether the page itself stays where it is, so that nothing laid over it, such as the top menu, can be scrolled away. */
const standsStill = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth && document.documentElement.scrollHeight <= window.innerHeight);

test.beforeEach(async ({ page }) => {
  await startGame(page);
});

test("each mission is a parchment on the board with its name, picture and prize alone; a click tells the rest, such as its guards, whom a watchtower counts", async ({ page }) => {
  const farm = (await missions(page)).locator('[data-mission="sunken-farm"]');
  // Few, and special: what the band goes looting for lies behind the gate of Hell.
  await expect(page.locator("[data-mission]")).toHaveCount(3);
  const pictures = page.locator("[data-mission] .quest-picture");
  for (const picture of await pictures.all()) expect(await picture.evaluate((image: HTMLImageElement) => image.decode().then(() => image.naturalWidth))).toBeGreaterThan(0);
  await expect(pictures).toHaveCount(3);
  await expect(farm).toContainText("150–240 gold");
  await expect(farm.locator(".quest-prize .gold-icon")).toBeVisible();
  await expect(farm).not.toContainText("the squatters");
  await expect(page).toHaveScreenshot("missions.png", KIT_LAYOUT);
  const known = await readMission(page, "Plunder the sunken farm");
  await expect(known).toContainText("Imps live there now");
  // Nobody anonymous has it done (Michal, 2026-12-28).
  await expect(known.locator(".quest-client")).toContainText("Grete Huber");
  await expect(known).toContainText("the squatters, a band");
  await expect(known).toContainText("Rough word");
  await expect(page).toHaveScreenshot("mission-known.png", KIT_LAYOUT);

  await page.getByRole("button", { name: "Back to camp" }).click();
  await (await building(page, "bell-of-alarms")).getByRole("button", { name: /Build/ }).click();
  await expect(funds(page)).toHaveText("300");
  await readMission(page, "Plunder the sunken farm");
  await expect(known).toContainText("Scouted");
  await expect(known).toContainText("4 × Imp");
});

test("what a client asked for is gone from the board once it is done, and a board with nothing left on it says so and leads back", async ({ page }) => {
  const board = await missions(page);
  await expect(board.locator(".quest-none")).toHaveCount(0);
  await hasDone(page, ["sunken-farm", "burning-chapel"]);
  await expect((await missions(page)).locator("[data-mission]")).toHaveCount(1);
  await expect(board.locator('[data-mission="relic-procession"]')).toBeVisible();

  await hasDone(page, ["sunken-farm", "burning-chapel", "relic-procession"]);
  await expect((await missions(page)).locator("[data-mission]")).toHaveCount(0);
  await expect(board.locator(".quest-none")).toBeInViewport(WHOLE);
  await expect(page).toHaveScreenshot("missions-none.png", KIT_LAYOUT);
  await board.getByRole("button", { name: "Back to camp" }).click();
  await expect(page.getByTestId("camp-screen")).toBeVisible();
  await expect(board).toHaveCount(0);
});

test("while Hell asks for a permit the missions for its papers come one after another, and the one before the last door only once the band has all of them", async ({ page }) => {
  const forPermit = page.locator("[data-mission]").filter({ hasText: /form|sign|door/i });
  await missions(page);
  await expect(forPermit).toHaveCount(0);
  for (const [papers, next] of ["Fetch a form", "Have the form sealed", "Get it signed", "Before the last door"].entries()) {
    await hasPapers(page, papers);
    await missions(page);
    await expect(forPermit).toHaveCount(1);
    await expect(forPermit).toContainText(next);
    await expectToFit(page, `the board with "${next}"`);
    await expect(await readMission(page, next)).toContainText(papers < 3 ? "Wouter Maes" : "Lambrecht Vos");
    await expectToFit(page, `what is known of "${next}"`);
  }
});

test("a mission for a relic can't be taken until there is a place for relics, and says so", async ({ page }) => {
  const known = await readMission(page, FOR_A_RELIC);
  const take = known.getByRole("button", { name: "Take it" });
  await expect(take).toBeDisabled();
  await expect(known).toContainText("Build the Reliquary first");
  // Nothing is paid for it: whoever wants it comes to fetch it.
  await expect(page.locator('[data-mission="relic-procession"] .gold-icon')).toHaveCount(0);
  await expect(page).toHaveScreenshot("mission-for-a-relic.png", KIT_LAYOUT);

  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Back to camp" }).click();
  await (await building(page, "reliquary")).getByRole("button", { name: /Build/ }).click();
  await takeMission(page, FOR_A_RELIC);
  await expect(page.getByTestId("muster-mission")).toContainText(FOR_A_RELIC);
});

test("a parchment stays where it is nailed, lit up, under the mouse", async ({ page }) => {
  const sheet = (await missions(page)).locator('[data-mission="burning-chapel"]');
  await page.mouse.move(0, 0);
  const lookOf = () => sheet.evaluate((element) => ({ place: JSON.stringify(element.getBoundingClientRect()), light: getComputedStyle(element).filter }));
  const before = await lookOf();
  await sheet.hover();
  await expect.poll(async () => (await lookOf()).light).not.toBe(before.light);
  expect((await lookOf()).place).toBe(before.place);
});

test("a click anywhere on a parchment tells what is known, of one mission at a time, and only from there is it taken", async ({ page }) => {
  const board = await missions(page);
  const known = board.locator(".quest-details:not([inert])");
  const click = (mission: string) => board.locator(`[data-mission="${mission}"]`).click({ position: { x: 60, y: 60 } });
  await expect(known).toHaveCount(0);
  await click("relic-procession");
  await expect(known).toContainText("comes for the toe");
  // Slid out over the one beside it, it leaves the rest to be clicked.
  await click("sunken-farm");
  await expect(known).toHaveCount(1);
  await expect(known).toContainText("Imps live there now");
  await page.keyboard.press("Escape");
  await expect(known).toHaveCount(0);
  await click("sunken-farm");
  await board.click({ position: { x: 5, y: 300 } });
  await expect(known).toHaveCount(0);
  await expect(board).toBeVisible();

  await click("sunken-farm");
  await known.getByRole("button", { name: "Take it" }).click();
  await expect(page.getByTestId("muster-mission")).toContainText("Plunder the sunken farm");
  await page.getByRole("button", { name: "Back to camp" }).click();
  await missions(page);
  await takeMission(page, "Silence the cantor");
  await expect(page.getByTestId("muster-mission")).toContainText("Silence the cantor");
});

test("in pixel art the parchments are pixel art too, in the same pixels, and so is the one beside the band", async ({ page }) => {
  await missions(page);
  await chooseLook(page, `pixel-${PIXEL}`);
  /** How many page pixels there are to a pixel of each picture drawn on the sheets. */
  const pixels = (within: string) => page.locator(`${within} canvas`).evaluateAll((canvases: HTMLCanvasElement[]) => canvases.map((canvas) => canvas.clientWidth / canvas.width));
  const expectInPixels = async (within: string, pictures: number) => {
    await expect.poll(async () => (await pixels(within)).filter((size) => Math.abs(size - PIXEL) < 0.1).length).toBe(pictures);
  };
  await expect(page.locator("[data-mission] img")).toHaveCount(0);
  // The paper and the print of each.
  await expectInPixels("[data-mission]", 2 * (await page.locator("[data-mission]").count()));
  await readMission(page, FOR_A_RELIC);
  await expect(page).toHaveScreenshot("missions-in-pixels.png", KIT_LAYOUT);
  // High enough for the sheet beside the band to show its print.
  await page.setViewportSize({ width: 1280, height: 900 });
  await takeMission(page, "Plunder the sunken farm");
  await expectInPixels(".quest-notice", 2);
});

test("the parchment beside the band stays as large as it is, whatever sums the bill on it comes to", async ({ page }) => {
  await takeMission(page, "Plunder the sunken farm");
  const heights = () => page.locator(".muster-side, .quest-bill > *").evaluateAll((parts) => parts.map((part) => part.getBoundingClientRect().height));
  for (const look of ["3d", `pixel-${PIXEL}`]) {
    await chooseLook(page, look);
    await expect(page.locator(".quest-notice canvas")).toHaveCount(look === "3d" ? 0 : 2);
    await expect.poll(() => page.evaluate(() => document.fonts.status)).toBe("loaded");
    const before = await heights();
    // A longer one than any band comes to, in place of the number beside the coins.
    await left(page).locator(".gold-sum").evaluate((sum) => sum.childNodes[1]!.replaceWith("−1209 to −1149"));
    await expect(left(page)).toContainText("−1209");
    expect(await heights()).toEqual(before);
  }
});

test("clicking who goes grows the bill, and nobody goes until picked", async ({ page }) => {
  await takeMission(page, "Plunder the sunken farm");
  const quick = page.getByRole("button", { name: "Quick battle" });
  await expect(quick).toBeDisabled();
  await expect(quick).toHaveAttribute("data-tip", "Choose at least one fighter.");
  await expect(setOut(page)).toBeDisabled();
  await expect(cost(page)).toHaveText("30 gold");
  await expect(left(page)).toHaveText("120 to 210 gold");

  const hag = lineUp(page).filter({ hasText: "Old Trui" });
  await expect(hag).toContainText("+12 gold");
  await hag.click();
  await expect(hag).toHaveAttribute("aria-pressed", "true");
  await expect(cost(page)).toHaveText("42 gold");
  await expect(left(page)).toHaveText("108 to 198 gold");
  await expect(quick).toBeEnabled();
  await lineUp(page).filter({ hasText: "Fat Mayken" }).click();
  await expect(cost(page)).toHaveText("54 gold");
  await expect(page).toHaveScreenshot("team.png", KIT_LAYOUT);

  await hag.click();
  await expect(hag).toHaveAttribute("aria-pressed", "false");
  await expect(cost(page)).toHaveText("42 gold");
});

test("the wounded stay behind, and the rest of the last team is picked again", async ({ page }) => {
  await startGame(page, "Mad Meg's mob", LEADER_FALLS.seed);
  await takeMission(page, "Plunder the sunken farm");
  for (const fighter of await lineUp(page).all()) await fighter.click();
  await page.getByRole("button", { name: "Quick battle" }).click();
  await learnAll(page);
  await page.getByRole("button", { name: "Back to camp" }).click();
  await takeMission(page);
  const wounded = lineUp(page).filter({ hasText: /Misses \d+ mission/ });
  await expect(wounded).not.toHaveCount(0);
  for (const fighter of await wounded.all()) {
    await expect(fighter).toBeDisabled();
    await expect(fighter).toHaveAttribute("aria-pressed", "false");
  }
  for (const fighter of await lineUp(page).and(page.locator(":enabled")).all()) await expect(fighter).toHaveAttribute("aria-pressed", "true");
});

test("on a phone every screen from the camp to after the battle keeps its top menu in sight, and its ways on", async ({ page }) => {
  const toCamp = page.getByRole("button", { name: "Back to camp" });
  const expectInSight = async (...parts: readonly Locator[]) => {
    for (const part of [funds(page), page.getByRole("button", { name: "Options" }), ...parts]) await expect(part).toBeInViewport(WHOLE);
    expect(await standsStill(page)).toBe(true);
  };
  await page.setViewportSize(PHONE);
  await expectInSight();
  await missions(page);
  await toCamp.scrollIntoViewIfNeeded();
  await expectInSight(toCamp);
  await expectInSight((await readMission(page)).getByRole("button", { name: "Take it" }));
  await page.keyboard.press("Escape");
  await takeMission(page);
  await lineUp(page).last().click();
  await expectInSight(cost(page), setOut(page), toCamp);
  await page.getByRole("button", { name: "Quick battle" }).click();
  await learnAll(page);
  await expectInSight(toCamp);
});
