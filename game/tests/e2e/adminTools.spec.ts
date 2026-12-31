import type { Page } from "@playwright/test";
import { expectOverLayout } from "./adminTools.ts";
import { band, building, chooseMission, funds, hellMap, learnAll, missions } from "./campPage.ts";
import { LEADER_FALLS } from "./dice.ts";
import { SECOND_PLAYER } from "./fakeSignInProvider.ts";
import { expect, test } from "./fixtures.ts";
import { GAMES_FROM_CAMP, OWN_COMPUTER, startGame } from "./newGame.ts";
import { signInAs } from "./signInPage.ts";

// A battle's own tools are checked where a battle is fought, in `tactics.spec.ts`, and a villager's where there is one, in `camp3d.spec.ts`. Where things stand needs no 3D.
test.use({ draws3d: false });

/** The corner's tools begin no further from the window's left edge than this, in pixels. */
const IN_THE_CORNER = 40;

/** What an admin is given on each screen, wherever they play. */
const ALL_OF_IT = {
  "how the band starts": 1,
  "debug and the way back, in camp": 2,
  "those and removing a building, on its card": 3,
  "those and the statuses, on a fighter's card": 3,
  "at the map of hell": 2,
  "at the missions board": 2,
  "where a team is picked": 2,
  "after a battle": 2,
};
const NOTHING = Object.fromEntries(Object.keys(ALL_OF_IT).map((screen) => [screen, 0]));

/** Goes through the screens of a game, and counts on each what only an admin is given: marked as such, and moving nothing. */
async function givenOnEachScreen(page: Page): Promise<Readonly<Record<keyof typeof ALL_OF_IT, number>>> {
  const given = () => expectOverLayout(page.locator("body"));
  await page.goto(GAMES_FROM_CAMP);
  // The site has answered by then who plays: what an admin is given comes with that.
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "New game" }).click();
  await expect(page.getByTestId("games-choose")).toBeVisible();
  const start = await given();

  await startGame(page, "Mad Meg's mob", LEADER_FALLS.seed);
  await expect(funds(page)).toBeVisible();
  const camp = await given();
  await building(page, "bonesetters-tent");
  const buildingsCard = await given();
  await band(page).last().click();
  await expect(page.locator("[data-fighter-card]")).toBeVisible();
  const fightersCard = await given();
  await hellMap(page);
  const map = await given();
  await page.keyboard.press("Escape");
  await missions(page);
  const board = await given();
  await chooseMission(page, "Plunder the sunken farm");
  const team = await given();
  await page.getByRole("button", { name: "Quick battle" }).click();
  await expect((await learnAll(page)).getByTestId("succession"), "who leads now, told beside the outcome").toBeVisible();
  return {
    "how the band starts": start,
    "debug and the way back, in camp": camp,
    "those and removing a building, on its card": buildingsCard,
    "those and the statuses, on a fighter's card": fightersCard,
    "at the map of hell": map,
    "at the missions board": board,
    "where a team is picked": team,
    "after a battle": await given(),
  };
}

/** In the corner, as everywhere (Michal, 2026-12-27: they stood somewhere near the middle). */
async function expectInTheCorner(page: Page) {
  expect((await page.locator(".hud-tools").boundingBox())!.x).toBeLessThan(IN_THE_CORNER);
}

test("an admin of the site is given all there is, marked, and it moves nothing on any screen", async ({ page }) => {
  await signInAs(page);
  expect(await givenOnEachScreen(page)).toEqual(ALL_OF_IT);
  await expectInTheCorner(page);
});

test("a guest and a player signed in are given nothing of it", async ({ page }) => {
  expect(await givenOnEachScreen(page), "a guest").toEqual(NOTHING);
  // Whoever signs in first is the admin.
  await signInAs(page);
  await page.goto("/account");
  await page.getByRole("button", { name: "Sign out" }).click();
  await signInAs(page, SECOND_PLAYER);
  expect(await givenOnEachScreen(page), "a player").toEqual(NOTHING);
});

test.describe("on the computer that serves the game", () => {
  test.use(OWN_COMPUTER);

  test("whoever plays is given the same as an admin of the site", async ({ page }) => {
    expect(await givenOnEachScreen(page)).toEqual(ALL_OF_IT);
    await expectInTheCorner(page);
  });
});
