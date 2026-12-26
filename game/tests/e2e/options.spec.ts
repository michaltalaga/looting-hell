import type { Locator } from "@playwright/test";
import { expect, test } from "./fixtures.ts";
import { startGame } from "./newGame.ts";
import { expectPicturesShown } from "./pictures.ts";
import { KIT_LAYOUT } from "./campPage.ts";
import { chooseLook, looks, openOptions, paces } from "./optionsTray.ts";

test.use({ draws3d: false });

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

test("the look of the game is chosen on the title screen or in the camp, and is the same in both", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("menuitem", { name: "Options" }).click();
  await expect(looks(page).getByRole("button")).toHaveText(["3D", "Pixel 2", "Pixel 3", "Pixel 4", "Drawn"]);
  await expect(chosen(looks(page))).toHaveText("3D");
  await looks(page).getByRole("button", { name: "Pixel 2" }).click();
  await expect(chosen(looks(page))).toHaveText("Pixel 2");
  await page.getByRole("button", { name: "Done" }).click();

  await startGame(page);
  const options = await openOptions(page);
  await expect(chosen(looks(options))).toHaveText("Pixel 2");
  await expectPicturesShown(looks(options).locator("img"));
  await expect(options).toHaveScreenshot("options.png", KIT_LAYOUT);
  await page.keyboard.press("Escape");
  await chooseLook(page, "pixel-4");

  await page.goto("/");
  await page.getByRole("menuitem", { name: "Options" }).click();
  await expect(chosen(looks(page))).toHaveText("Pixel 4");
});

/** The strokes of a volume's tally that are to be seen, in ink or in pixel art. */
const strokes = (slider: Locator) => slider.locator("..").locator("svg:visible path");

/** Clicks each of these strokes, counted from 1, right on it, and checks that the volume is counted up to it. */
async function countUpTo(slider: Locator, nths: readonly number[]): Promise<void> {
  for (const nth of nths) {
    const stroke = await strokes(slider).nth(nth - 1).boundingBox();
    const place = await slider.boundingBox();
    if (!stroke || !place) throw new Error("The tally isn't shown");
    await slider.click({ position: { x: stroke.x + stroke.width / 2 - place.x, y: place.height / 2 } });
    await expect(slider).toHaveValue(String(nth * 5));
    await expect(slider.locator("..").locator("svg:visible .counted")).toHaveCount(nth);
  }
}

test("a volume is counted up to the stroke that is clicked, dragged to or reached by the keys, in ink and in pixel art", async ({ page }) => {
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
  await options.locator('[data-look="pixel-3"]').click();
  await countUpTo(inCamp, [20, 11, 1]);

  const place = (await inCamp.boundingBox())!;
  await page.mouse.move(place.x + place.width / 2, place.y + place.height / 2);
  await page.mouse.down();
  await expect(inCamp).toHaveValue("50");
  await page.mouse.move(place.x - 30, place.y + place.height / 2, { steps: 4 });
  await expect(inCamp, "before the first stroke there is nothing").toHaveValue("0");
  await page.mouse.up();
  await inCamp.press("ArrowRight");
  await inCamp.press("ArrowRight");
  await expect(inCamp).toHaveValue("10");
  await expect(options.locator(".sound-music output")).toHaveText("10");
});

test("the checkbox in the options is crossed out by a click on it or on its words, and stays so", async ({ page }) => {
  await startGame(page);
  const checkbox = (options: Locator) => options.getByRole("checkbox", { name: "Mute when the game is in the background" });
  const cross = (options: Locator) => options.locator(".ink-checkbox .cross:visible");
  const options = await openOptions(page);
  await expect(checkbox(options)).toBeChecked();
  await expect(cross(options)).toHaveCount(2);
  await options.getByText("Mute when the game").click();
  await expect(checkbox(options)).not.toBeChecked();
  await expect(cross(options)).toHaveCount(0);
  await checkbox(options).click();
  await expect(cross(options)).toHaveCount(2);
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

test("in pixel art the icons of gold and of the options are in pixels as large as the game's, and in 3D they are painted", async ({ page }) => {
  await startGame(page);
  const icons = [page.getByRole("img", { name: "gold" }), page.getByRole("button", { name: "Options" }).locator(".painted-icon")];
  for (const size of [2, 3, 4]) {
    await chooseLook(page, `pixel-${size}`);
    for (const icon of icons) expect(await pixelsOf(icon)).toEqual([size, size]);
  }
  await chooseLook(page, "3d");
  for (const icon of icons) for (const side of await pixelsOf(icon)) expect(side).toBeLessThan(0.5);
});
