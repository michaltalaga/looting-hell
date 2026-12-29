import type { Page } from "@playwright/test";
import { KIT_LAYOUT, chooseRaid, lineUp, musterView, setOut, takeMission } from "./campPage.ts";
import { expect, test } from "./fixtures.ts";
import { WHOLE } from "./inSight.ts";
import { startGame } from "./newGame.ts";
import { chooseLook } from "./optionsTray.ts";
import { DRAWN, TEST_IN_3D_MS } from "./patience.ts";
import { brightnessOf, GLOW, glowOfHell } from "./pictures.ts";

// Picking a team from the band in 3D before the gate of Hell, drawn on the CPU, so it runs with the other heavy 3D specs.

/** Small enough to be drawn quickly on a CPU. */
const WINDOW = { width: 960, height: 640 };
/** Whoever has stepped forward is at least this many times as tall as before. */
const NEARER = 1.12;
/** Whoever goes is at least this many times as bright as somebody in the same clothes who stays. */
const IN_THE_LIGHT = 1.4;
/** The part of the room somebody takes in the picture that they fill themselves, whichever way they stand: from here to there, as shares of its width and height. */
const BODY = { from: [0.35, 0.3], to: [0.65, 0.75] } as const;
/** Seen in the middle of the window is whoever is no further from it than this, in pixels: figures aren't alike at both ends of a line. */
const IN_THE_MIDDLE = 6;

test.describe.configure({ timeout: TEST_IN_3D_MS });
test.use({ viewport: WINDOW });

const fighter = (page: Page, name: string) => lineUp(page).filter({ hasText: name });
/** How tall somebody is on the screen, in pixels. */
const tallness = async (page: Page, name: string) => (await fighter(page, name).boundingBox())?.height ?? Number.NaN;
/** How bright somebody is in the picture, from 0 for black to 255 for white. */
const brightness = async (page: Page, name: string) => {
  const picture = await page.screenshot(DRAWN);
  const { x, y, width, height } = (await fighter(page, name).boundingBox())!;
  const [[left, top], [right, bottom]] = [BODY.from, BODY.to];
  return brightnessOf(page, picture, { x: Math.round(x + width * left), y: Math.round(y + height * top), width: Math.round(width * (right - left)), height: Math.round(height * (bottom - top)) });
};
/** How far the middle of the band is from that of the window, in pixels, and how much of the mission's sheet anybody stands behind. */
const whereTheyStand = async (page: Page) => {
  const boxes = await lineUp(page).evaluateAll((buttons) => buttons.map((button) => button.getBoundingClientRect().toJSON() as DOMRect));
  const sheet = (await page.getByTestId("muster-mission").boundingBox())!;
  const middle = (Math.min(...boxes.map(({ left }) => left)) + Math.max(...boxes.map(({ right }) => right))) / 2;
  return { offMiddle: Math.abs(middle - WINDOW.width / 2), behindSheet: boxes.filter(({ left, top }) => left < sheet.x + sheet.width && top < sheet.y + sheet.height).length };
};

test("the band stands before the gate, and whoever is clicked steps forward, and back", async ({ page }) => {
  await startGame(page);
  await takeMission(page, "Plunder the sunken farm");
  await expect(musterView(page)).toHaveAttribute("data-view", "gate");
  await expect(lineUp(page)).toHaveCount(6);
  await expect(setOut(page)).toBeDisabled();
  const far = await tallness(page, "Old Trui");
  const others = await tallness(page, "Neel Ladle");
  const { offMiddle, behindSheet } = await whereTheyStand(page);
  expect(offMiddle).toBeLessThan(IN_THE_MIDDLE);
  expect(behindSheet).toBe(0);
  await expect(page.getByRole("heading", { name: "Who goes down?" })).toBeInViewport(WHOLE);

  // What sending somebody means is read by pointing at them, all of it in sight.
  await fighter(page, "Old Trui").hover();
  const tip = fighter(page, "Old Trui").getByRole("tooltip");
  await expect(tip).toContainText("Toughness");
  await expect(tip).toBeInViewport(WHOLE);
  const lit = page.locator(".covering.pointed");
  await expect(lit).toHaveCount(1);
  // They light up themselves, where they are seen.
  const [light, person] = [await lit.boundingBox(), await fighter(page, "Old Trui").boundingBox()];
  expect(Math.abs(light!.x + light!.width / 2 - (person!.x + person!.width / 2))).toBeLessThan(person!.width);

  await fighter(page, "Old Trui").click();
  await expect(fighter(page, "Old Trui")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("mission-cost")).toHaveText("42 gold");
  await expect(setOut(page)).toBeEnabled();
  await expect(page.getByRole("heading", { name: "Who goes down?" })).toBeHidden();
  await fighter(page, "Mother Geertruy").click();
  await page.mouse.move(0, 0);
  for (const name of ["Old Trui", "Mother Geertruy"]) await expect.poll(() => tallness(page, name), DRAWN).toBeGreaterThan(far * NEARER);
  expect(await tallness(page, "Neel Ladle")).toBeCloseTo(others, 0);
  await expect(page).toHaveScreenshot("team-3d.png", { ...KIT_LAYOUT, ...DRAWN });
  expect(await glowOfHell(page, musterView(page), DRAWN)).toBeGreaterThan(GLOW);

  const near = await tallness(page, "Old Trui");
  await fighter(page, "Old Trui").click();
  await expect(fighter(page, "Old Trui")).toHaveAttribute("aria-pressed", "false");
  await expect.poll(() => tallness(page, "Old Trui"), DRAWN).toBeLessThan(near - 2);
});

test("in pixel art too, whoever goes stands in the light and whoever stays in the dark, and all who go in one line", async ({ page }) => {
  await startGame(page);
  await chooseLook(page, "pixel-3");
  await takeMission(page, "Plunder the sunken farm");
  await expect(musterView(page)).toHaveAttribute("data-state", "ready", DRAWN);
  // Two dressed alike, so only the light tells them apart.
  const [goes, stays] = ["Lijsbet Two-Pans", "Neel Ladle"];
  const far = await tallness(page, goes);
  for (const name of [goes, "Mother Geertruy"]) await fighter(page, name).click();
  await page.mouse.move(0, 0);
  for (const name of [goes, "Mother Geertruy"]) await expect.poll(() => tallness(page, name), DRAWN).toBeGreaterThan(far * NEARER);
  await expect.poll(async () => (await brightness(page, goes)) / (await brightness(page, stays)), DRAWN).toBeGreaterThan(IN_THE_LIGHT);
  await expect.poll(async () => Math.abs((await tallness(page, goes)) - (await tallness(page, "Mother Geertruy"))), DRAWN).toBeLessThan(2);
});

test("those picked walk off into Hell with nothing over the picture, until a key is pressed, then their battle opens, made ready meanwhile", async ({ page }) => {
  await startGame(page);
  await chooseRaid(page);
  await expect(musterView(page)).toHaveAttribute("data-state", "ready", DRAWN);
  const seen = page.locator(".muster-stage");
  await setOut(page).click();
  await expect(setOut(page)).toBeHidden();
  await expect(lineUp(page).first()).toBeHidden();
  await expect(page.getByTestId("mission-cost")).toBeHidden();
  await expect(seen).toBeVisible();
  // Their battle is made ready meanwhile, with nothing of it seen, nor its opening begun.
  const battle = page.getByTestId("hex-battle");
  await expect(battle).toHaveAttribute("data-unseen", "", DRAWN);
  await expect(battle).toBeHidden();
  await expect(page.getByTestId("battle-opening")).toHaveCount(0);
  await page.keyboard.press("Space");
  await expect(page.getByTestId("battle-opening")).toContainText("Rob the toll-gate", DRAWN);
  await expect(battle).toBeVisible();
  await expect(battle).not.toHaveAttribute("data-unseen");
});
