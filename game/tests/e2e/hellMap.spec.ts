import type { Page } from "@playwright/test";
import { atRest } from "./atRest.ts";
import { FOR_A_RELIC, KIT_LAYOUT, chooseMission, chooseRaid, funds, hellMap, learnAll, setOut } from "./campPage.ts";
import { expect, test } from "./fixtures.ts";
import { WHOLE } from "./inSight.ts";
import { startGame } from "./newGame.ts";
import { chooseLook } from "./optionsTray.ts";
import { hasReliquary } from "./savedGame.ts";

// Choosing where in hell to go looting, on the map behind the gate of Hell. The gate itself is clicked with the rest of the 3D camp (camp3d.spec.ts).
test.use({ draws3d: false });

/** A phone's window, less its browser's address bar. */
const PHONE = { width: 390, height: 700 };
/** The size of pixel art looked at: so many page pixels to an art pixel. */
const PIXEL = 3;
/** Dice by which the first quick battle of Mad Meg's mob is won, whichever mission it is. */
const FIRST_IS_WON = 7;

/** The quill draws a level in about ten seconds; a slow machine draws fewer of its frames. */
const DRAWN_WITHIN = 60_000;

const map = (page: Page) => page.getByTestId("map-screen");
const district = (page: Page, name: string) => map(page).locator("[data-district]").filter({ hasText: name });
const level = (page: Page, name: string) => map(page).locator("[data-level]").filter({ hasText: name });
/** What of the map is still rolled up. */
const roll = (page: Page) => map(page).locator(".hell-map-roll");
/** The slip of parchment on it: what opens the way further down. */
const slip = (page: Page) => roll(page).locator(".hell-map-key");
/** The map as long as the quill is drawing on it. */
const beingDrawn = (page: Page) => map(page).locator(".hell-map-sheet.being-drawn");
/** The sheet beside the map, that tells of what is looked at. */
const told = (page: Page) => map(page).locator(".hell-map-told");
const goThere = (page: Page) => map(page).getByRole("button", { name: "Go there" });
/** Fights at once with everybody, and comes home. */
const fightAndComeHome = async (page: Page, tells = "Victory") => {
  await page.getByRole("button", { name: "Quick battle" }).click();
  const afterBattle = await learnAll(page);
  await expect(afterBattle).toContainText("Victory");
  await expect(afterBattle).toContainText(tells);
  await page.getByRole("button", { name: "Back to camp" }).click();
  await expect(page.getByTestId("camp-screen")).toBeVisible();
};

test("a band picks a district of hell on the map, learns what goes on there and how dangerous it is, and goes", async ({ page }) => {
  await startGame(page);
  await hellMap(page);
  await expect(map(page).locator("[data-level]")).toHaveCount(1);
  await expect(map(page).locator("[data-district]")).toHaveCount(5);
  const picture = map(page).locator(".hell-map-spread img.hell-map-picture");
  expect(await picture.evaluate((image: HTMLImageElement) => image.decode().then(() => image.naturalWidth))).toBeGreaterThan(0);
  await expect(told(page)).toContainText("Right behind the gate");
  await expect(goThere(page)).toHaveCount(0);

  await district(page, "Indulgence Market").click();
  await expect(told(page)).toContainText("Indulgence Market");
  await district(page, "Ferry Landing").click();
  await expect(told(page)).not.toContainText("Indulgence Market");
  await expect(told(page)).toContainText("Rob the toll-gate");
  await expect(told(page)).toContainText("Toll-imps, a handful");
  await expect(told(page).getByRole("img", { name: "Danger 1 of 5" })).toBeVisible();
  await expect(told(page).locator(".gold-icon")).toBeVisible();
  // Nobody sends them there, so nobody is named.
  await expect(told(page).locator(".quest-client")).toHaveCount(0);
  await page.mouse.move(0, 0);
  await expect(page).toHaveScreenshot("map.png", KIT_LAYOUT);

  await goThere(page).click();
  await expect(page.getByTestId("muster-mission")).toContainText("Rob the toll-gate");
  await expect(setOut(page)).toBeDisabled();
  // The way there isn't forgotten when the page is loaded anew.
  await page.reload();
  await expect(page.getByTestId("muster-mission")).toContainText("Rob the toll-gate");
  await page.getByRole("button", { name: "Back to camp" }).click();
  await expect(page.getByTestId("camp-screen")).toBeVisible();
  await expect(map(page)).toHaveCount(0);
});

test("the thing itself on the map lights up under the mouse and is clicked as well as its name", async ({ page }) => {
  await startGame(page);
  await hellMap(page);
  const kitchens = map(page).locator('[data-covers="district kitchens"]');
  await page.mouse.move(0, 0);
  // It rises as the map unrolls.
  const { x, y, width, height } = await atRest(kitchens);
  // Its middle, clear of the name that hangs over its foot.
  await page.mouse.move(x + width / 2, y + height * 0.4);
  await expect(kitchens).toHaveClass(/pointed/);
  await page.mouse.click(x + width / 2, y + height * 0.4);
  await expect(district(page, "Kitchens")).toHaveAttribute("aria-pressed", "true");
  await expect(goThere(page)).toBeVisible();
});

test("the map is left for the camp by its button, by Escape and by a click beside it", async ({ page }) => {
  await startGame(page);
  const ways = [
    () => map(page).getByRole("button", { name: "Back to camp" }).click(),
    () => page.keyboard.press("Escape"),
    () => page.mouse.click(4, 400),
  ];
  for (const leave of ways) {
    await hellMap(page);
    await leave();
    await expect(map(page)).toHaveCount(0);
    await expect(page.getByTestId("camp-screen")).toBeVisible();
  }
});

test("a raid pays what is carried out of it, and something else goes on in its district after", async ({ page }) => {
  await startGame(page, undefined, FIRST_IS_WON);
  await chooseRaid(page, "Ferry Landing");
  await fightAndComeHome(page);
  await hellMap(page);
  await district(page, "Ferry Landing").click();
  await expect(told(page).locator(".hell-map-raid")).not.toHaveText("Rob the toll-gate");
});

test("what lies deeper is told by nothing until a raid finds the way, its relic is won and the way is opened, which unrolls the map", async ({ page }) => {
  await startGame(page, undefined, FIRST_IS_WON);
  await hasReliquary(page);
  await hellMap(page);
  await roll(page).click();
  await expect(told(page)).toContainText("Nobody in the band knows the way yet");
  await expect(slip(page)).toHaveCount(0);
  await expect(map(page)).not.toContainText("Dis");
  await page.keyboard.press("Escape");

  // Whoever wins the relic finds where it fits, however little they have raided.
  await chooseMission(page, FOR_A_RELIC);
  await expect(page.getByTestId("muster-mission")).not.toContainText("Opens the way");
  await fightAndComeHome(page, "They found a way further down");
  await hellMap(page);
  await expect(slip(page)).toContainText("Toe of St. Servatius");
  await expect(slip(page).locator("img")).toBeVisible();
  await expect(told(page)).toContainText("You have the");
  await expect(told(page).locator(".hell-map-relic img")).toBeVisible();
  await expect(map(page).getByRole("button", { name: "Open the way" })).toBeVisible();
  await expect(map(page).locator("[data-district]")).toHaveCount(5);
  await page.mouse.move(0, 0);
  await expect(page).toHaveScreenshot("map-way-found.png", KIT_LAYOUT);

  const high = async () => (await map(page).locator(".hell-map-unrolled").boundingBox())!.height;
  const before = await high();
  await slip(page).click();
  await expect(beingDrawn(page)).toBeVisible();
  await expect.poll(high).toBeGreaterThan(before * 1.3);
  // A quill draws the level first, and nothing gives it away before.
  await expect(map(page).locator(".hell-map-quill")).toBeVisible();
  await expect(district(page, "Tax House")).toBeVisible({ timeout: DRAWN_WITHIN });
  await expect(beingDrawn(page)).toHaveCount(0, { timeout: DRAWN_WITHIN });
  await expect(map(page).locator(".hell-map-quill, .hell-map-film")).toHaveCount(0);
  await expect(level(page, "Dis, the Walled City")).toBeVisible();
  await expect(level(page, "Dis, the Walled City")).toHaveAttribute("aria-pressed", "true");
  await expect(map(page).locator("[data-district]:visible")).toHaveCount(9);
  await expect(slip(page)).toHaveCount(0);
  await page.mouse.move(0, 0);
  await expect(page).toHaveScreenshot("map-second-level.png", KIT_LAYOUT);
  // The keyboard is still at the map, though the button that had it is gone.
  await page.keyboard.press("Escape");
  await expect(map(page)).toHaveCount(0);
  // It is open for good.
  await page.reload();
  await hellMap(page);
  await expect(map(page).locator("[data-level]")).toHaveCount(2);
  await district(page, "Tax House").click();
  await expect(goThere(page)).toBeEnabled();
  await page.keyboard.press("Escape");
  await page.getByTestId("camp-screen").getByRole("button", { name: "Missions", exact: true }).click();
  await expect(page.locator('[data-mission="relic-procession"]')).toHaveCount(0);
});

test("in pixel art the map is pixel art too, in the same pixels", async ({ page }) => {
  await startGame(page);
  await chooseLook(page, `pixel-${PIXEL}`);
  await hellMap(page);
  const size = () => map(page).locator(".hell-map-spread canvas.hell-map-picture").evaluate((canvas: HTMLCanvasElement) => canvas.clientWidth / canvas.width);
  await expect.poll(size).toBeCloseTo(PIXEL, 1);
  await district(page, "Kitchens").click();
  await expect(page).toHaveScreenshot("map-in-pixels.png", KIT_LAYOUT);
});

test("on a phone the map, what is told of a district and the way there are all to be had", async ({ page }) => {
  await page.setViewportSize(PHONE);
  await startGame(page);
  await hellMap(page);
  for (const part of [".hell-map-unrolled", ".hell-map-roll"]) await expect(map(page).locator(part)).toBeInViewport(WHOLE);
  await district(page, "Ferry Landing").click();
  await expect(goThere(page)).toBeInViewport(WHOLE);
  await expect(funds(page)).toBeInViewport(WHOLE);
  await told(page).getByText("Toll-imps").scrollIntoViewIfNeeded();
  await expect(told(page).getByText("Toll-imps")).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await goThere(page).click();
  await expect(page.getByTestId("muster-mission")).toContainText("Rob the toll-gate");
});
