import { fileURLToPath } from "node:url";
import type { Locator, Page } from "@playwright/test";
import { band, scene } from "./campPage.ts";
import { expect, test } from "./fixtures.ts";
import { startGame } from "./newGame.ts";
import { chooseLook, cursorSizes, openOptions } from "./optionsTray.ts";

// The cursor itself is the browser's to draw and on no screenshot, so the tests ask what the browser was given for it, and
// look at the one the game draws on the page near the window's edges.
test.use({ draws3d: false, showsCursor: true });

/** The sizes on offer, each with its length in page pixels. */
const SIZES = [["Small", 24], ["Medium", 32], ["Large", 48], ["Huge", 64]] as const;
const [USUAL, HUGE] = [32, 64];

const chosen = (among: Locator) => among.getByRole("button", { pressed: true });
const drawn = (page: Page) => page.locator(".drawn-cursor");

/** So near the left edge the game draws the cursor, all of it still inside the window. */
const AT_LEFT_EDGE = 4;

/** The cursor the browser has for something on the page: its picture, and how long that is there. */
const cursorOver = (thing: Locator) =>
  thing.evaluate(async (element) => {
    const { cursor } = getComputedStyle(element);
    const [, source, density = "1"] = /^(?:image-set\()?url\("([^"]+)"\)(?: ([\d.]+)(?:x|dppx))?/.exec(cursor) ?? [];
    if (source === undefined) return { picture: cursor, length: 0 };
    const picture = new Image();
    picture.src = source;
    await picture.decode();
    return { picture: source, length: Math.round(picture.naturalHeight / Number(density)) };
  });

/** Opens the title screen with the mouse in the middle of it: a browser now and then tells a new page of a mouse that nobody has moved yet, at 0, 0, which is the window's edge. */
async function openTitle(page: Page): Promise<void> {
  const { width, height } = page.viewportSize()!;
  await page.goto("/");
  await page.mouse.move(width / 2, height / 2);
}

test("the cursor's size is chosen on the title screen or in the camp, changes at once and is remembered in both", async ({ page }) => {
  const everywhere = page.locator("body");
  await openTitle(page);
  await expect.poll(() => cursorOver(everywhere)).toMatchObject({ length: USUAL });
  await page.getByRole("menuitem", { name: "Options" }).click();
  await expect(cursorSizes(page).getByRole("button")).toHaveText(SIZES.map(([name]) => name));
  await expect(chosen(cursorSizes(page))).toHaveText("Medium");
  for (const [name, pixels] of SIZES) {
    await cursorSizes(page).getByRole("button", { name }).click();
    await expect(chosen(cursorSizes(page))).toHaveText(name);
    await expect.poll(() => cursorOver(everywhere)).toMatchObject({ length: pixels });
  }
  await page.getByRole("button", { name: "Done" }).click();

  await startGame(page);
  await expect.poll(() => cursorOver(everywhere)).toMatchObject({ length: HUGE });
  const inCamp = cursorSizes(await openOptions(page));
  await expect(chosen(inCamp)).toHaveText("Huge");
  await inCamp.getByRole("button", { name: "Large" }).click();
  await expect.poll(() => cursorOver(everywhere)).toMatchObject({ length: 48 });

  await openTitle(page);
  await expect.poll(() => cursorOver(everywhere)).toMatchObject({ length: 48 });
  await page.getByRole("menuitem", { name: "Options" }).click();
  await expect(chosen(cursorSizes(page))).toHaveText("Large");
});

test("the cursor is drawn as the game is, painted or in pixel art, and has another edge over what can be clicked", async ({ page }) => {
  await startGame(page);
  const ground = page.locator("body");
  const clickable = [page.getByRole("button", { name: "Options" }), scene(page).locator("[data-plot]").first(), band(page).first()];
  const seen: string[] = [];
  for (const look of ["3d", "pixel-2"]) {
    await chooseLook(page, look);
    const plain = await cursorOver(ground);
    expect(plain.length).toBe(USUAL);
    const [lit, ...others] = await Promise.all(clickable.map(cursorOver));
    expect(lit?.length).toBe(USUAL);
    expect(lit?.picture).not.toBe(plain.picture);
    for (const other of others) expect(other).toEqual(lit);
    seen.push(plain.picture, lit!.picture);
  }
  expect(new Set(seen).size, "the two looks share no picture").toBe(4);
});

test("near the window's edges, where a browser shows no cursor of a page's, the game draws it itself, over a dialog too", async ({ page }) => {
  const { width, height } = page.viewportSize()!;
  await openTitle(page);
  await expect.poll(() => cursorOver(page.locator("body"))).toMatchObject({ length: USUAL });
  await expect(drawn(page)).toHaveCount(0);
  await page.mouse.move(width - 40, height - 5);
  await expect(drawn(page)).toBeVisible();
  await page.mouse.move(width / 2, height / 2);
  await expect(drawn(page)).toHaveCount(0);

  await page.getByRole("menuitem", { name: "Options" }).click();
  await cursorSizes(page).getByRole("button", { name: "Huge" }).click();
  for (const look of ["3d", "pixel-2"]) {
    await page.locator(`[data-look="${look}"]`).click();
    await page.mouse.move(AT_LEFT_EDGE, height / 2);
    await expect(drawn(page)).toBeVisible();
    const place = (await drawn(page).boundingBox())!;
    expect(Math.hypot(place.x - AT_LEFT_EDGE, place.y - height / 2), "its point is right at the mouse").toBeLessThan(HUGE / 8);
    await expect(drawn(page)).toHaveScreenshot(`cursor-${look}.png`, { stylePath: fileURLToPath(new URL("drawnCursor.css", import.meta.url)) });
  }
});
