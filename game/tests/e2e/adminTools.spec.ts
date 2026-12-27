import { expectOverLayout } from "./adminTools.ts";
import { band, building, chooseMission, learnAll, missions } from "./campPage.ts";
import { expect, test } from "./fixtures.ts";
import { SEED } from "./dice.ts";
import { OWN_COMPUTER, startGame } from "./newGame.ts";

// The battle's own tools are checked where a battle is fought, in `tactics.spec.ts`. Where things stand needs no 3D.
test.use({ ...OWN_COMPUTER, draws3d: false });

/** The corner's tools begin no further from the window's left edge than this, in pixels. */
const IN_THE_CORNER = 40;

test("what only an admin is given is marked, and moves nothing on any screen", async ({ page }) => {
  const screen = page.locator("body");
  await page.goto(`/games?seed=${SEED}`);
  await page.getByRole("button", { name: "New game" }).click();
  await expect(page.getByRole("group", { name: "How the band starts" })).toBeVisible();
  expect(await expectOverLayout(screen), "how the band starts").toBe(1);

  await startGame(page);
  const corner = await expectOverLayout(screen);
  expect(corner, "debug and the way back").toBe(2);
  await building(page, "bonesetters-tent");
  expect(await expectOverLayout(screen), "and removing the building").toBe(corner + 1);
  await band(page).last().click();
  await expect(page.locator("[data-fighter-card]")).toBeVisible();
  expect(await expectOverLayout(screen), "and the fighter's statuses").toBe(corner + 1);
  await missions(page);
  expect(await expectOverLayout(screen), "at the missions board").toBe(corner);
  await chooseMission(page);
  expect(await expectOverLayout(screen), "where a team is picked").toBe(corner);
  await page.getByRole("button", { name: "Quick battle" }).click();
  await expect((await learnAll(page)).getByTestId("succession"), "who leads now, told beside the outcome").toBeVisible();
  expect(await expectOverLayout(screen), "after a battle").toBe(corner);
  // In the corner, as everywhere (Michal, 2026-12-27: they stood somewhere near the middle).
  expect((await screen.locator(".hud-tools").boundingBox())!.x).toBeLessThan(IN_THE_CORNER);
});
