import type { Locator, Page } from "@playwright/test";
import { chooseMission } from "./campPage.ts";
import { expect, test } from "./fixtures.ts";
import { listenTo, PERSONS_BROWSER, UNHEARD } from "./listener.ts";
import { startGame } from "./newGame.ts";

test.use({ draws3d: false });

const slider = (within: Page | Locator, name: string) => within.getByRole("slider", { name });

/** Opens the sound options from the button that floats over the camp. */
async function openSound(page: Page) {
  await page.getByTestId("sound").getByRole("button").click();
  const options = page.getByRole("group", { name: "Sound" });
  await expect(options).toBeVisible();
  return options;
}

test("a browser driven by a program, as in tests and previews, is played nothing and fetches no sound", async ({ page }) => {
  const listener = await listenTo(page, { asPerson: false });
  await page.goto("/");
  await page.getByRole("menuitem", { name: "Options" }).click();
  await page.getByRole("button", { name: "Done" }).click();
  await startGame(page);
  const options = await openSound(page);
  await slider(options, "Master volume").fill("100");
  await page.keyboard.press("Escape");
  await chooseMission(page);
  expect(await listener.engines()).toBe(0);
  expect([...listener.files]).toEqual([]);
});

test.describe("in a person's browser", () => {
  test.use(PERSONS_BROWSER);

  test("the camp has music and surroundings once the player clicks, as loud as the options say", async ({ page }) => {
    const listener = await listenTo(page, { asPerson: true });
    await startGame(page);
    expect(await listener.loudness(), "before the first click on the page").toBe(0);
    const options = await openSound(page);
    await expect.poll(() => listener.loudness()).toBeGreaterThan(UNHEARD);
    await expect.poll(() => [...listener.files]).toEqual(expect.arrayContaining([expect.stringMatching(/^music-camp-/), "ambience-hell"]));

    await slider(options, "Master volume").fill("0");
    await expect.poll(() => listener.loudness()).toBeLessThan(UNHEARD);
    await slider(options, "Master volume").fill("60");
    await expect.poll(() => listener.loudness()).toBeGreaterThan(UNHEARD);
    await slider(options, "Music").fill("0");
    await slider(options, "Sound effects").fill("0");
    await expect.poll(() => listener.loudness()).toBeLessThan(UNHEARD);

    await page.reload();
    const again = await openSound(page);
    await expect(slider(again, "Master volume")).toHaveValue("60");
    await expect(slider(again, "Music")).toHaveValue("0");
  });

  test("after a battle a heart beats while a fate is awaited", async ({ page }) => {
    const listener = await listenTo(page, { asPerson: true });
    await startGame(page);
    await chooseMission(page, "Rob the toll-gate");
    await page.getByRole("button", { name: "Quick battle" }).click();
    await expect(page.getByTestId("after-battle")).toHaveAttribute("data-phase", "choosing");
    await expect.poll(() => [...listener.files]).toEqual(expect.arrayContaining(["heartbeat", "fate-told", "bell"]));
    await page.getByTestId("after-battle").locator("button[data-fighter]").first().click();
    await expect.poll(() => listener.loudness()).toBeGreaterThan(UNHEARD);
  });
});
