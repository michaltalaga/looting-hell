import type { Page } from "@playwright/test";
import { missions, readMission, takeMission } from "./campPage.ts";
import { expect, test } from "./fixtures.ts";
import { startGame } from "./newGame.ts";
import { chooseLook } from "./optionsTray.ts";

// A page asks for its fonts by a link of its own, apart from the styles that name them, so one may be named and never come.
test.use({ draws3d: false });

/** The fonts that the texts in sight are to be written in, each with whether it has come. */
async function fontsInSight(page: Page): Promise<Record<string, boolean>> {
  return page.evaluate(async () => {
    await document.fonts.ready;
    const bare = (family = "") => family.trim().replace(/^["']|["']$/g, "");
    const come = new Set([...document.fonts].filter(({ status }) => status === "loaded").map(({ family }) => bare(family)));
    const written = [...document.body.querySelectorAll("*")].filter((element) => element.checkVisibility() && [...element.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim()));
    const named = written.map((element) => bare(getComputedStyle(element).fontFamily.split(",")[0]));
    return Object.fromEntries(named.map((family) => [family, come.has(family)]));
  });
}

async function expectFontsToCome(page: Page, screen: string): Promise<void> {
  const fonts = await fontsInSight(page);
  expect(Object.keys(fonts), screen).not.toHaveLength(0);
  expect(Object.keys(fonts).filter((family) => !fonts[family]), `${screen}: named, but never came`).toEqual([]);
}

test("every text is written in the font its style names, from the title screen to picking a team", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("menuitem", { name: "Options" }).click();
  await expectFontsToCome(page, "the title screen's options");
  await startGame(page);
  await expectFontsToCome(page, "the camp");
  await missions(page);
  await expectFontsToCome(page, "the missions");
  await chooseLook(page, "pixel-3");
  await readMission(page);
  await expectFontsToCome(page, "the missions in pixel art");
  await takeMission(page);
  await expectFontsToCome(page, "picking a team");
  await page.goto("/games");
  await expect(page.getByRole("button", { name: "Continue" })).toBeVisible();
  await expectFontsToCome(page, "the games");
});

test("a mission's parchment is written by hand, and the rest of its screen is not", async ({ page }) => {
  await startGame(page);
  const board = await missions(page);
  const fontOf = (name: string) => board.getByText(name).first().evaluate((element) => getComputedStyle(element).fontFamily);
  const byHand = await fontOf("Rob the toll-gate");
  expect(await fontOf("Guarded by")).toBe(byHand);
  expect(await page.getByRole("button", { name: "Back to camp" }).evaluate((element) => getComputedStyle(element).fontFamily)).not.toBe(byHand);
});
