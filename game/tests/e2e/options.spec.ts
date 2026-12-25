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
  await expect(looks(page).getByRole("button")).toHaveText(["3D", "Pixel 2", "Pixel 3", "Pixel 4"]);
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
