import type { Locator } from "@playwright/test";
import { expect, test } from "./fixtures.ts";
import { startGame } from "./newGame.ts";
import { openOptions, paces } from "./optionsTray.ts";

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
