import type { Page } from "@playwright/test";
import { expect, refuse3d, test } from "./fixtures.ts";
import { answerLate } from "./pace.ts";
import { signInAs } from "./signInPage.ts";
import { band, chooseMission, funds, hiring, recruit } from "./campPage.ts";
import { expectToWear } from "./kitWorn.ts";
import { SEED } from "./dice.ts";
import { GAMES_FROM_CAMP, GAMES_LAYOUT, leadWarband, startGame } from "./newGame.ts";
import { expectPicturesShown } from "./pictures.ts";

/** How long a save takes, in milliseconds, for a player to be quicker with their next click. */
const STILL_SAVING_MS = 1500;
/** How long a slow machine with no graphics card may take over the pictures of whole bands. */
const BAND_DRAWN = { timeout: 60_000 };
const PHONE = { width: 390, height: 844 };

const list = (page: Page) => page.getByTestId("games-list");
/** A warband on either screen, with what is told of it. */
const troop = (page: Page, warband: string) => page.getByRole("article", { name: warband });

/** Opens the list of games from the title screen, as a player does. The title's intro is skipped (less motion) so a busy machine can't outlast the wait; the games screens are then seen with full motion. */
async function openGames(page: Page): Promise<void> {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`/?seed=${SEED}`);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.getByRole("menuitem", { name: /Campaign/ }).click();
  await expect(list(page)).toBeVisible();
}

/** Starts a game with the warband, in camp at once, and comes back to the list of games once the camp has saved it. */
async function newGame(page: Page, warband: string): Promise<string> {
  await page.goto(GAMES_FROM_CAMP);
  await page.getByRole("button", { name: "New game" }).click();
  const gameId = await leadWarband(page, warband);
  await page.goto("/games");
  await expect(list(page)).toBeVisible();
  return gameId;
}

test("a guest starts a game with the warband they choose, and finds it in their games", async ({ page }) => {
  await openGames(page);
  await expect(page.locator("[data-game]")).toHaveCount(0);
  await expect(page.getByText(/playing as a guest/)).toBeVisible();

  await page.getByRole("button", { name: "New game" }).click();
  const choices = page.getByTestId("games-choose");
  await expect(choices.getByRole("heading", { level: 2 })).toHaveText(["Mad Meg's mob", "Landsknecht company"]);
  await expect(troop(page, "Landsknecht company").getByRole("img")).toHaveCount(6);
  await expect(troop(page, "Landsknecht company")).toContainText("600 gold");
  await page.getByRole("button", { name: "Back" }).click();
  await expect(list(page)).toBeVisible();

  await newGame(page, "Landsknecht company");
  await troop(page, "Landsknecht company").getByRole("button", { name: "Continue" }).click();
  await expect(funds(page)).toHaveText("600");
});

test("the bands' pictures are taken once and kept in the browser: opened again, the games show the same ones without drawing anything in 3D", async ({ page }) => {
  const bands = page.locator(".band-together");
  const pictures = bands.getByRole("img").locator("img");
  /** Opens the choice of a warband, and gives the pictures it shows once everybody is there. */
  const choosing = async () => {
    await page.goto("/games");
    await page.getByRole("button", { name: "New game" }).click();
    await expect(bands).toHaveCount(2);
    for (const band of await bands.all()) await expect(band).toHaveCSS("opacity", "1", BAND_DRAWN);
    await expect(pictures).toHaveCount(9);
    await expectPicturesShown(pictures);
    return pictures.evaluateAll((all) => all.map((picture) => (picture as HTMLImageElement).src));
  };
  const first = await choosing();
  await page.addInitScript(refuse3d);
  expect(await choosing()).toEqual(first);
});

// Its camp and its mission are opened too, which are quicker without 3D.
test.describe("in a browser without 3D", () => {
  test.use({ draws3d: false });

  test("a game shows its whole band in full view, its gold and how many battles it has fought, and a click on the band goes on with it", async ({ page }) => {
    await openGames(page);
    await newGame(page, "Mad Meg's mob");
    const mob = troop(page, "Mad Meg's mob");
    const fighters = mob.getByRole("img");
    await expect(fighters).toHaveCount(3);
    // A fighter's picture has room above their head for a weapon held high, which may reach past the window's edge.
    for (const fighter of await fighters.all()) await expect(fighter).toBeInViewport({ ratio: 0.9 });
    await expect(mob).toContainText("500 gold");
    await expect(mob).toContainText("Before the first battle");

    await fighters.first().click();
    await expect(page.getByTestId("camp-screen")).toBeVisible();
    // Whoever starts a game with them has the same three people.
    for (const name of ["Mad Meg", "Kenau Hasselaer", "Mariken of Nijmegen"]) await expect(band(page).filter({ hasText: name })).toHaveCount(1);
    await chooseMission(page, "Plunder the sunken farm");
    await page.getByRole("button", { name: "Quick battle" }).click();
    await expect(page.getByTestId("after-battle")).toBeVisible();
    const gold = await funds(page).innerText();
    await page.goto("/games");
    await expect(mob).toContainText("After 1 battle");
    await expect(mob).toContainText(`${gold} gold`);
  });

  test("whoever has a game already may start the next one straight in camp, past the fight for the gate", async ({ page }) => {
    await openGames(page);
    await page.getByRole("button", { name: "New game" }).click();
    await expect(troop(page, "Mad Meg's mob")).toBeVisible();
    const starts = page.getByRole("group", { name: "How the band starts" });
    await expect(starts, "a first game has nothing to skip").toHaveCount(0);
    await newGame(page, "Mad Meg's mob");
    await page.getByRole("button", { name: "New game" }).click();
    await expect(starts.getByRole("button", { name: "Fight for the gate" })).toHaveAttribute("aria-pressed", "true");
    await starts.getByRole("button", { name: "Straight to camp" }).click();
    await leadWarband(page, "Mad Meg's mob");
  });

  test("a change made while the one before is still being saved is kept, however soon the player leaves", async ({ page }) => {
    await startGame(page);
    await answerLate(page, STILL_SAVING_MS);
    await chooseMission(page, "Plunder the sunken farm");
    await page.getByRole("button", { name: "Quick battle" }).click();
    // The battle's outcome is recorded once it is shown; its save is still on its way (answered late) as the player leaves.
    await expect(page.getByTestId("after-battle")).toBeVisible();
    await page.goto("/games");
    await expect(troop(page, "Mad Meg's mob")).toContainText("After 1 battle");
  });

  test("a change whose save hasn't arrived as the page is loaded anew is there all the same", async ({ page }) => {
    await startGame(page);
    // Nothing this page saves gets away, as where the site is slow and the next page asks for the game sooner.
    await page.evaluate(() => {
      const ask = window.fetch;
      window.fetch = (address, init) => init?.method === "PUT" ? new Promise(() => {}) : ask(address, init);
    });
    await chooseMission(page, "Plunder the sunken farm");
    await expect(page.getByTestId("muster-screen")).toBeVisible();
    await page.reload();
    await expect(page.getByTestId("muster-mission")).toContainText("Plunder the sunken farm");
  });

  test("a button's colour says what it does, before a warband is chosen and in the camp of one with no look of its own", async ({ page }) => {
    await openGames(page);
    await newGame(page, "Landsknecht company");
    const named = (name: string | RegExp) => page.getByRole("button", { name });
    await expectToWear(named("Continue"), "button-onward-normal");
    await expectToWear(named("New game"), "button-make-normal");
    await expectToWear(named(/^Delete/), "button-destroy-normal");
    await expectToWear(named("Main menu"), "button-other-normal");
    await named("Continue").click();
    await expectToWear(hiring(await recruit(page, "Halberdier")), "button-make-normal");
  });
});

test("a game is deleted only once the player confirms", async ({ page }) => {
  await openGames(page);
  await newGame(page, "Mad Meg's mob");
  const game = troop(page, "Mad Meg's mob");
  await game.getByRole("button", { name: "Delete Mad Meg's mob" }).click();
  await game.getByRole("button", { name: "Keep" }).click();
  await expect(page.locator("[data-game]")).toHaveCount(1);

  await game.getByRole("button", { name: "Delete Mad Meg's mob" }).click();
  await game.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.locator("[data-game]")).toHaveCount(0);
  await page.reload();
  await expect(list(page)).toBeVisible();
  await expect(page.locator("[data-game]")).toHaveCount(0);
});

test("a guest's games move to their account when they sign in, and follow the account to another browser", async ({ page, openElsewhere }) => {
  await openGames(page);
  const gameId = await newGame(page, "Mad Meg's mob");

  await signInAs(page);
  await page.goto("/games");
  await expect(page.locator(`[data-game="${gameId}"]`)).toBeVisible();
  await expect(page.getByText(/playing as a guest/)).toHaveCount(0);

  const elsewhere = await openElsewhere();
  await signInAs(elsewhere);
  await elsewhere.goto("/games");
  await expect(elsewhere.locator(`[data-game="${gameId}"]`)).toBeVisible();

  await page.goto("/account");
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.goto("/games");
  await expect(list(page)).toBeVisible();
  await expect(page.locator(`[data-game="${gameId}"]`)).toHaveCount(0);
});

test("the games screens are laid out tidily on a desktop and a phone", async ({ page }) => {
  await openGames(page);
  await newGame(page, "Mad Meg's mob");
  await newGame(page, "Landsknecht company");
  // Times differ run to run; their place under the band is what counts.
  const mask = [page.locator(".troop-played")];
  await expect(page).toHaveScreenshot("list-desktop.png", { ...GAMES_LAYOUT, mask });
  await page.getByRole("button", { name: "New game" }).click();
  await expect(page).toHaveScreenshot("choose-desktop.png", { ...GAMES_LAYOUT, fullPage: true });
  await page.setViewportSize(PHONE);
  await expect(page).toHaveScreenshot("choose-phone.png", { ...GAMES_LAYOUT, fullPage: true });
  await page.getByRole("button", { name: "Back" }).click();
  await page.mouse.move(0, 0);
  await expect(page).toHaveScreenshot("list-phone.png", { ...GAMES_LAYOUT, mask, fullPage: true });
  // The band below holds its weapons up to the first game's buttons, and mustn't take the clicks meant for them.
  const above = page.locator("[data-game]").first().getByRole("button", { name: /^Delete/ });
  const { width, height } = (await above.boundingBox())!;
  await above.click({ position: { x: width / 2, y: height - 4 } });
  await expect(page.getByText("Delete this game for good?")).toBeVisible();
});
