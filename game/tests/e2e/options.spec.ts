import type { Locator } from "@playwright/test";
import { expect, test } from "./fixtures.ts";
import { startGame } from "./newGame.ts";
import { KIT_LAYOUT } from "./campPage.ts";
import { openOptions, paces } from "./optionsTray.ts";

test.use({ draws3d: false });

/** How many page pixels one of the game's own is wide. */
const PIXEL = 2;

const chosen = (among: Locator) => among.getByRole("button", { pressed: true });

test("how fast fighters move in battle is chosen on the title screen or in the camp, and is remembered in both", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("menuitem", { name: "Options" }).click();
  const onTitle = paces(page);
  await expect(onTitle.getByRole("button")).toHaveText(["Normal", "Fast", "Very fast"]);
  await expect(chosen(onTitle)).toHaveText("Normal");
  await onTitle.getByRole("button", { name: "Fast", exact: true }).click();
  await expect(chosen(onTitle)).toHaveText("Fast");
  await page.getByRole("button", { name: "Done" }).click();

  await startGame(page);
  const inCamp = paces(await openOptions(page));
  await expect(chosen(inCamp)).toHaveText("Fast");
  await inCamp.getByRole("button", { name: "Very fast" }).click();
  await expect(chosen(inCamp)).toHaveText("Very fast");
  await page.reload();
  await expect(chosen(paces(await openOptions(page)))).toHaveText("Very fast");

  await page.goto("/");
  await page.getByRole("menuitem", { name: "Options" }).click();
  await expect(chosen(paces(page))).toHaveText("Very fast");
});

/** A look the game had once, as a browser may still remember it. */
const PUT_AWAY = "3d";

test("the game is in pixel art, with no look to choose, for whoever once chose another too", async ({ page }) => {
  await page.addInitScript((look) => window.localStorage.setItem("looting-hell.look", look), PUT_AWAY);
  await page.goto("/");
  await page.getByRole("menuitem", { name: "Options" }).click();
  await expect(paces(page)).toBeVisible();
  await expect(page.locator("[data-look]")).toHaveCount(0);

  await startGame(page);
  const options = await openOptions(page);
  await expect(page.locator("[data-look]")).toHaveCount(0);
  await expect(page.locator(":root")).toHaveAttribute("data-game-look", `pixel-${PIXEL}`);
  await expect(options).toHaveScreenshot("options.png", KIT_LAYOUT);
});

/** The strokes of a volume's tally that are to be seen, in ink or in pixel art. */
const strokes = (slider: Locator) => slider.locator("..").locator(".tally-strokes:visible path");

/** What is grabbed to drag a volume. */
const handle = (slider: Locator) => slider.locator("..").locator(".tally-handle");

/** The middle of something on the page, from its left. */
const middleOf = async (thing: Locator): Promise<number> => {
  const box = await thing.boundingBox();
  if (!box) throw new Error("It isn't shown");
  return box.x + box.width / 2;
};

/** Clicks each of these strokes, counted from 1, right on it, and checks that the volume is counted up to it and the handle stands there. */
async function countUpTo(slider: Locator, nths: readonly number[]): Promise<void> {
  for (const nth of nths) {
    const stroke = strokes(slider).nth(nth - 1);
    const place = (await slider.boundingBox())!;
    await slider.click({ position: { x: await middleOf(stroke) - place.x, y: place.height / 2 } });
    await expect(slider).toHaveValue(String(nth * 5));
    await expect(slider.locator("..").locator(".tally-strokes:visible .counted")).toHaveCount(nth);
    expect(Math.abs(await middleOf(handle(slider)) - await middleOf(stroke))).toBeLessThan(2);
  }
}

test("a volume is counted up to the stroke that is clicked, dragged to or reached by the keys", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("menuitem", { name: "Options" }).click();
  const onTitle = page.getByRole("slider", { name: "Music" });
  await expect(strokes(onTitle)).toHaveCount(20);
  await countUpTo(onTitle, [1, 13, 20]);
  await page.getByRole("button", { name: "Done" }).click();

  await startGame(page);
  const options = await openOptions(page);
  const inCamp = options.getByRole("slider", { name: "Music" });
  await expect(inCamp).toHaveValue("100");
  await countUpTo(inCamp, [1, 7, 20]);

  const place = (await inCamp.boundingBox())!;
  await page.mouse.move(await middleOf(handle(inCamp)), place.y + place.height / 2);
  await page.mouse.down();
  await page.mouse.move(place.x + place.width / 2, place.y + place.height / 2, { steps: 4 });
  await expect(inCamp).toHaveValue("50");
  await page.mouse.move(place.x - 30, place.y + place.height / 2, { steps: 4 });
  await expect(inCamp, "before the first stroke there is nothing").toHaveValue("0");
  await page.mouse.up();
  await inCamp.press("ArrowRight");
  await inCamp.press("ArrowRight");
  await expect(inCamp).toHaveValue("10");
  await expect(options.locator(".sound-music .sound-value")).toHaveText("10");
});

test("the checkbox in the options is crossed out by a click on it or on its words, and stays so", async ({ page }) => {
  await startGame(page);
  const checkbox = (options: Locator) => options.getByRole("checkbox", { name: "Mute when the game is in the background" });
  const cross = (options: Locator) => options.locator(".ink-checkbox .cross:visible");
  const options = await openOptions(page);
  await expect(checkbox(options)).toBeChecked();
  await expect(cross(options)).toHaveCount(1);
  await options.getByText("Mute when the game").click();
  await expect(checkbox(options)).not.toBeChecked();
  await expect(cross(options)).toHaveCount(0);
  await checkbox(options).click();
  await expect(cross(options)).toHaveCount(1);
  await checkbox(options).press("Space");
  await expect(checkbox(options)).not.toBeChecked();
  await page.reload();
  await expect(checkbox(await openOptions(page))).not.toBeChecked();
});

/** A picture behind an element: how many of the screen's pixels each of its own is wide and high. */
const pixelsOf = (element: Locator) =>
  element.evaluate(async (box) => {
    const picture = new Image();
    picture.src = getComputedStyle(box).backgroundImage.slice('url("'.length, -'")'.length);
    await picture.decode();
    const { width, height } = box.getBoundingClientRect();
    return [width / picture.naturalWidth, height / picture.naturalHeight];
  });

test("the icons of gold and of the options are in pixels as large as the game's", async ({ page }) => {
  await startGame(page);
  const icons = [page.getByRole("img", { name: "gold" }), page.getByRole("button", { name: "Options" }).locator(".painted-icon")];
  for (const icon of icons) expect(await pixelsOf(icon)).toEqual([PIXEL, PIXEL]);
});

test("the player's games stand before Hell in the game's pixels", async ({ page }) => {
  await startGame(page);
  await page.goto("/games");
  await expect.poll(() => page.locator(".games-app").evaluate((app) => getComputedStyle(app, "::before").backgroundImage)).toContain(`before-hell-pixel-${PIXEL}`);
});
