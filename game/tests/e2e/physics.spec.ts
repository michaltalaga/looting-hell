import { fileURLToPath } from "node:url";
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures.ts";

/** A small crowd, so the CPU-drawn frames of CI come quickly; the seed fixes who stands where. */
const BENCH = "/physics?fighters=20&seed=7";
const CROWD = 20;
/** How long the bench may take to load Havok and bake the body, and remains to come to rest, drawn on the CPU. */
const LOADED = { timeout: 60_000 };
const RESTED = { timeout: 150_000 };
/**
 * The 3D view and the measured costs differ every run, so screenshots show only the panel, without
 * the costs and with the 3D view behind its rounded corners hidden. CI's Chromium draws the game's
 * fonts a little apart from a cloud session's, as much as a moved line of text, so the screenshot
 * hides the letters too and holds the panel's layout; the tests check its words.
 */
const LAYOUT_ONLY = { stylePath: fileURLToPath(new URL("./blastPanelLayout.css", import.meta.url)) };
/** A screenshot waits for two frames alike, and a frame of the 3D view drawn on the CPU takes a while. */
const DRAWN = { timeout: 60_000 };
/**
 * CI draws on a CPU shared with other tests, a second or more a frame, and physics moves at most a
 * tenth of a second a frame: loading, a blast and its remains coming to rest take minutes there.
 */
const SLOW_TEST = 240_000;
/** A small window: drawn on the CPU, a frame costs about its number of pixels. The panel still fits, and leaves the middle of the board clear. */
const SMALL_WINDOW = { width: 800, height: 480 };

test.describe.configure({ timeout: SLOW_TEST });
test.use({ viewport: SMALL_WINDOW });

const reading = (page: Page, key: string) => page.locator(`[data-reading="${key}"]`);
const count = async (page: Page, key: string) => Number(await reading(page, key).textContent());

async function openBench(page: Page): Promise<void> {
  await page.goto(BENCH);
  await expect(page.locator("#bench")).toHaveAttribute("data-ready", "true", LOADED);
  await expect(reading(page, "standing")).toHaveText(String(CROWD));
}

async function expectAllAtRest(page: Page): Promise<void> {
  await expect(reading(page, "flyingRagdolls")).toHaveText("0", RESTED);
  await expect(reading(page, "flyingPieces")).toHaveText("0", RESTED);
  expect((await count(page, "standing")) + (await count(page, "lying"))).toBe(CROWD);
}

test("a bomb throws the fighters around it and tears the nearest apart, and their remains come to rest", async ({ page }) => {
  await openBench(page);
  await expect(page.getByRole("heading", { name: "Blast test" })).toBeVisible();
  await expect(page.locator(".bench-tally-label")).toHaveText(["Standing", "Thrown", "Pieces", "Fallen"]);
  await expect(page.locator(".bench-gauges dt")).toHaveText(["Physics", "Physics, worst", "Poses", "Frame", "Bodies moving"]);
  await expect(page.locator(".bench-hud")).toHaveScreenshot("blast-test-panel.png", { ...LAYOUT_ONLY, ...DRAWN, mask: [page.locator(".bench-gauges dd")] });
  await page.getByRole("button", { name: "Drop a bomb" }).click();
  await expect(reading(page, "standing")).not.toHaveText(String(CROWD));
  await expect.poll(async () => (await count(page, "flyingRagdolls")) + (await count(page, "flyingPieces")) + (await count(page, "lying"))).toBeGreaterThan(0);
  await expectAllAtRest(page);
  expect(await count(page, "lying")).toBeGreaterThan(0);
});

test("a click on the ground drops a bomb there", async ({ page }) => {
  await openBench(page);
  const canvas = page.getByTestId("bench-canvas");
  const box = (await canvas.boundingBox())!;
  await canvas.click({ position: { x: box.width / 2, y: box.height / 2 } });
  await expect(reading(page, "standing")).not.toHaveText(String(CROWD));
  await expectAllAtRest(page);
});

test("five bombs fall at once", async ({ page }) => {
  await openBench(page);
  await page.getByRole("button", { name: "Five bombs" }).click();
  await expect.poll(() => count(page, "standing")).toBeLessThan(CROWD);
  await expectAllAtRest(page);
});

test.describe("copying the numbers", () => {
  test.use({ permissions: ["clipboard-read", "clipboard-write"] });

  test("puts every reading on the clipboard in one line", async ({ page }) => {
    await openBench(page);
    await page.getByRole("button", { name: "Copy numbers" }).click();
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    expect(copied).toContain(`standing ${CROWD}`);
    expect(copied).toContain("physics");
  });
});
