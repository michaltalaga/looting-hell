import { fileURLToPath } from "node:url";
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./fixtures.ts";
import { DRAWN, skipOpening } from "./battlePage.ts";
import { chooseMission, learnFates, lineUp, takeMission } from "./campPage.ts";
import { OWN_COMPUTER, startGame } from "./newGame.ts";
import { countPixels, expectPicturesShown, framesDrawn, inSquaresOf, shownAs } from "./pictures.ts";
import { openOptions, paces } from "./optionsTray.ts";

/** While the CPU draws the board, taking one screenshot takes seconds (over 5 s in CI). */
const SCREENSHOT_TAKEN = { timeout: 60_000 };
/** The computer's whole turn, played out step by step at a couple of frames a second. */
const ENEMY_TURN = { timeout: 120_000 };
/** Screenshots show the layout only: the 3D board and the letters are hidden (see `battle.spec.ts`). */
const LAYOUT_ONLY = { threshold: 0.6, stylePath: fileURLToPath(new URL("layoutOnly.css", import.meta.url)), ...SCREENSHOT_TAKEN };
/** Where on the board, as a share of its height from the top, to look for the lit deployment hexes. */
const ZONE_SEARCH = [0.9, 0.85, 0.8, 0.75, 0.7, 0.65, 0.6, 0.55, 0.5];
/** Every look a mission has, in the tray's order, and the one it starts in. */
const LOOKS = ["pixel-2", "pixel-2-perspective", "pixel-3", "pixel-3-perspective", "pixel-4", "pixel-4-perspective", "3d", "pixel-3-old-figures"];
const FIRST_LOOK = "3d";
/** The page's pixels an art pixel takes, by look. */
const PIXEL_SIZES = { "pixel-2": 2, "pixel-3": 3, "pixel-4": 4 } as const;
/** How far above a fighter's name tag to click to reach a hex two or three steps in front of them, in pixels. */
const STEP_AHEAD = 10;
/** How far to the side of the hex straight ahead to look for a free one, in pixels: about a hex either way. */
const STEPS_ASIDE = [0, -45, 45, -90, 90];
/** How soon a click on the board shows in the fighter's steps left. */
const STEP_ANSWERED = { timeout: 5_000 };

/** A window with few pixels to draw, and the part of it where only the board shows. */
const SMALL_WINDOW = { width: 960, height: 540 };
const SMALL_BOARD = { x: 290, y: 70, width: 670, height: 380 };
/** The part of that board looked at for its pixels: whole art pixels of every size, clear of the panels. */
const PATCH = { x: 300, y: 96, width: 480, height: 360 };
/** Turns the player takes at most until the sides have met and drawn blood. */
const MOST_TURNS = 40;
/** How the line about a strike tells of wounds. */
const WOUNDED = /[1-9]\d* wounds?/;
/** How far below its name tag a fighter's chest is in that window, in pixels. */
const CHEST_BELOW_TAG = 45;

// Drawn on the CPU, the 3D board makes every test here slow.
test.describe.configure({ timeout: 300_000 });

const chips = (page: Page, standing: string) => page.locator(`.tactics-chip.standing-${standing}`);

async function openBoard(page: Page): Promise<Locator> {
  await startGame(page);
  await chooseMission(page);
  await page.getByRole("button", { name: "Start the mission" }).click();
  await expect(page.getByTestId("battle-opening")).toContainText("Rob the toll-gate", DRAWN);
  return skipOpening(page);
}

/** Clicks up the middle of the board until a click lands in the lit zone and sets a fighter down. */
async function setOneDown(page: Page): Promise<void> {
  const board = page.getByTestId("battlefield");
  const box = (await board.boundingBox())!;
  for (const share of ZONE_SEARCH) {
    await board.click({ position: { x: box.width / 2, y: box.height * share } });
    if ((await chips(page, "placed").count()) > 0) return;
  }
  throw new Error("No click landed in the deployment zone");
}

/** Clicks the hexes ahead of the fighter until one takes them: something may stand on any of them, as the board is another whenever a battlefield is added. */
async function takeAStep(page: Page, chip: Locator, nameTag: Locator): Promise<void> {
  const before = await chip.textContent();
  const tag = (await nameTag.boundingBox())!;
  for (const aside of STEPS_ASIDE) {
    await page.mouse.click(tag.x + tag.width / 2 + aside, tag.y - STEP_AHEAD);
    const walked = await expect(chip).not.toHaveText(before ?? "", STEP_ANSWERED).then(() => true, () => false);
    if (walked) return;
  }
  throw new Error("No hex ahead of the fighter took them");
}

/** Has the next fighter of the player's do nothing in their turn, and tells who. */
async function passTurn(page: Page): Promise<string> {
  await expect(page.getByTestId("turn")).toHaveText("Your turn", ENEMY_TURN);
  const next = chips(page, "ready").first();
  const name = (await next.locator(".chip-name").textContent()) ?? "";
  await next.click();
  await expect(chips(page, "acting")).toHaveCount(1);
  await page.getByRole("button", { name: "End activation" }).click();
  await expect(chips(page, "acting")).toHaveCount(0);
  return name;
}

test("the muster leads into the mission: set the band down by hand, take turns with the enemy at the pace chosen, retreat to the aftermath", async ({ page }) => {
  const battle = await openBoard(page);
  await expect(battle).toHaveAttribute("data-phase", "deployment");
  await expect(battle).toContainText("Rob the toll-gate");
  await expect(page.getByTestId("round")).toHaveText("Deployment");
  // Only whoever makes the game may end a battle as they like.
  await expect(page.getByTestId("end-battle")).toHaveCount(0);
  await expect(page.getByTestId("enemies")).toHaveText("The enemy hides somewhere in the north");
  const band = await chips(page, "toPlace").count();
  expect(band).toBeGreaterThan(1);
  await expect(page.getByRole("button", { name: "Start the battle" })).toBeDisabled();
  await expect(page).toHaveScreenshot("deployment.png", LAYOUT_ONLY);

  await setOneDown(page);
  await expect(chips(page, "placed")).toHaveCount(1);
  await expect(chips(page, "toPlace")).toHaveCount(band - 1);
  await page.getByRole("button", { name: "Set the rest down" }).click();
  await expect(chips(page, "placed")).toHaveCount(band);
  await page.getByRole("button", { name: "Start the battle" }).click();
  await expect(battle).toHaveAttribute("data-phase", "fighting");
  await expect(page.getByTestId("round")).toHaveText("Round 1");

  await paces(await openOptions(battle)).getByRole("button", { name: "Very fast" }).click();
  await expect(paces(battle).getByRole("button", { pressed: true })).toHaveText("Very fast");
  await page.keyboard.press("Escape");
  await expect(paces(battle)).toBeHidden();

  // The opening side alternates by round, so the enemy may move first.
  await expect(page.getByTestId("turn")).toHaveText("Your turn", ENEMY_TURN);
  const first = chips(page, "ready").first();
  const name = await first.getAttribute("data-fighter");
  await first.click();
  const acting = page.locator(`.tactics-chip[data-fighter="${name}"]`);
  await expect(acting).toHaveClass(/standing-acting/);
  await takeAStep(page, acting, page.locator(`[data-testid="fighter-tag"][data-fighter="${name}"]`));
  // The walk plays out; then the fighter has either steps left, or none and their activation ended by itself.
  const walkedOn = async () => (await page.getByTestId("turn").textContent()) === "Your turn" || ((await acting.getAttribute("class")) ?? "").includes("standing-spent");
  await expect.poll(walkedOn, ENEMY_TURN).toBe(true);
  // An activation ends by itself only as the walk is made, so a fighter still acting once the walk has played out acts until told to stop.
  if (((await acting.getAttribute("class")) ?? "").includes("standing-acting")) await page.getByRole("button", { name: "End activation" }).click();
  await expect(acting).toHaveClass(/standing-spent/);
  await expect(page.getByTestId("turn")).toHaveText("Your turn", ENEMY_TURN);
  await expect(page).toHaveScreenshot("fighting.png", LAYOUT_ONLY);

  await page.getByRole("button", { name: "Retreat" }).click();
  await expect(page.getByTestId("battle-ending").getByAltText("Defeat")).toBeVisible(DRAWN);
  await page.getByTestId("banner").getByRole("button", { name: "Count the losses" }).click(DRAWN);
  await learnFates(page, DRAWN);
  const aftermath = page.getByTestId("aftermath-screen");
  await expect(aftermath).toContainText("Rob the toll-gate");
  await expect(aftermath).toContainText("Upkeep for this mission");
  await expect(page.getByTestId("fates").locator("[data-fighter]")).toHaveCount(band);
});

/** How much of a patch of the board is whole squares of this size. */
const boardInSquaresOf = async (page: Page, size: number) => inSquaresOf(page, shownAs(await page.screenshot({ clip: PATCH, ...SCREENSHOT_TAKEN })), size);

test("a mission is drawn in ordinary 3D, or as pixel art in the size chosen from the Look tray, and the choice is kept", async ({ page }) => {
  const battle = await openBoard(page);
  await page.getByRole("button", { name: "Set the rest down" }).click();
  const band = await chips(page, "placed").count();
  const look = page.getByRole("button", { name: /^Look/ });
  await expect(look).toContainText("3D");

  await look.click();
  const cards = page.getByRole("group", { name: "Looks" }).getByRole("button");
  await expect(cards).toHaveCount(LOOKS.length);
  expect(await cards.evaluateAll((all) => all.map((card) => (card as HTMLElement).dataset["look"]))).toEqual(LOOKS);
  await expect(page.locator(`[data-look="${FIRST_LOOK}"]`)).toHaveAttribute("aria-pressed", "true");
  await expectPicturesShown(cards.locator("img"));
  await expect(page).toHaveScreenshot("looks.png", { ...LAYOUT_ONLY, mask: [cards.locator("img")] });
  await look.click();
  await expect(cards).toHaveCount(0);

  // Pixel art is as many page pixels wide in any window, and a small one is drawn faster.
  await page.setViewportSize(SMALL_WINDOW);
  for (const id of ["pixel-2", "pixel-3", "pixel-4"] as const) {
    await look.click();
    await page.locator(`[data-look="${id}"]`).click();
    await expect(cards).toHaveCount(0);
    await expect(battle).toHaveAttribute("data-state", "ready", DRAWN);
    // The battle goes on as it was: only its look changes.
    await expect(chips(page, "placed")).toHaveCount(band);
    // The new look is drawn a frame or two after the board reports ready, so wait for its pixels.
    await expect.poll(() => boardInSquaresOf(page, PIXEL_SIZES[id]), { message: id, timeout: DRAWN.timeout }).toBe(1);
  }

  // A mission later on opens in the look chosen last.
  await page.getByRole("button", { name: "Start the battle" }).click();
  await expect(page.getByTestId("turn")).toHaveText("Your turn", ENEMY_TURN);
  await page.getByRole("button", { name: "Retreat" }).click();
  expect(await page.evaluate(() => JSON.stringify(Object.fromEntries(Object.entries(localStorage))))).toContain("pixel-4");
});

/** How many pixels of the board have the colour of blood lying on the ground in pixel art, which draws every spot in the same. */
async function bloodOnGround(page: Page): Promise<number> {
  const picture = await page.screenshot({ clip: SMALL_BOARD, ...SCREENSHOT_TAKEN });
  return countPixels(page, picture, (red, green, blue) => Math.abs(red - 101) + Math.abs(green - 14) + Math.abs(blue - 17) < 6);
}

test.describe("in a small window, which is drawn faster", () => {
  test.use({ viewport: SMALL_WINDOW });

  test.describe("on the computer that serves the game", () => {
    test.use(OWN_COMPUTER);

    test("a battle is ended as picked, and what follows it shows the fates picked", async ({ page }) => {
      await openBoard(page);
      await page.getByTestId("end-battle").getByRole("button").click();
      const tray = page.getByRole("group", { name: "End the battle" });
      const line = (name: string) => tray.locator("[data-fighter]").filter({ hasText: name });
      const pick = async (name: string, fate: string) => {
        await line(name).click();
        await tray.getByRole("button", { name: fate, exact: true }).click();
        await expect(line(name)).toContainText(fate);
      };
      await expect(line("Kaat the Sack")).toContainText("Stands");
      await pick("Mother Geertruy", "Dead");
      await pick("Kaat the Sack", "Lost an eye");
      await pick("Fat Mayken", "Deep wounds");
      await pick("Old Trui", "Full recovery");
      await expect(tray).toBeInViewport({ ratio: 1 });
      await expect(page).toHaveScreenshot("end-by-hand.png", LAYOUT_ONLY);
      await tray.getByRole("button", { name: "End the battle" }).click();

      await expect(page.getByTestId("battle-ending").getByAltText("Victory")).toBeVisible(DRAWN);
      await page.getByTestId("banner").getByRole("button", { name: "Count the losses" }).click(DRAWN);
      const afterBattle = page.getByTestId("after-battle");
      await expect(afterBattle).toHaveAttribute("data-phase", "choosing", DRAWN);
      await afterBattle.getByRole("button", { name: "Tell me all of them" }).click();
      const fates = { "Mother Geertruy": "dead", "Kaat the Sack": "scarred", "Fat Mayken": "wounded", "Old Trui": "recovered" };
      for (const [name, fate] of Object.entries(fates)) await expect(afterBattle.locator("button[data-fighter]").filter({ hasText: name })).toHaveAttribute("data-fate", fate, DRAWN);
      await expect(afterBattle.locator("[data-fate]")).toHaveCount(Object.keys(fates).length);
      await afterBattle.getByRole("button", { name: "Count the loot" }).click();
      await expect(page.getByTestId("aftermath-screen")).toContainText("Victory");
    });

    test("the last battle is fought again with the same team, as often as wanted", async ({ page }) => {
      await startGame(page);
      await takeMission(page);
      const team = lineUp(page);
      for (const index of [0, 2, 3]) await team.nth(index).click();
      await page.getByRole("button", { name: "Quick battle" }).click();
      await expect(page.getByTestId("after-battle")).toBeVisible();
      for (let time = 0; time < 2; time += 1) {
        await page.getByTestId("history").getByRole("button", { name: "Go back", exact: true }).click();
        await page.getByRole("button", { name: /^Fight again: Before / }).click();
        await expect(page.getByTestId("hex-battle")).toHaveAttribute("data-state", "ready", DRAWN);
        await expect(page.locator(".tactics-chip .chip-name")).toHaveText(["Mother Geertruy", "Kaat the Sack", "Fat Mayken"]);
        // Left before its end, it is still the last battle.
        await page.reload();
        await expect(page.getByTestId("muster-screen")).toBeVisible();
      }
    });
  });

  test.describe("on the computer that serves the game", () => {
    test.use(OWN_COMPUTER);

    test("a turn, and then a retreat, are taken back, and the statistics tell of the battle as it went in the end", async ({ page }) => {
      const battle = await openBoard(page);
      const goBack = battle.getByTestId("history");
      const earlier = goBack.getByRole("group", { name: "Go back" });
      await page.getByRole("button", { name: "Set the rest down" }).click();
      await page.getByRole("button", { name: "Start the battle" }).click();
      const first = await passTurn(page);
      const second = await passTurn(page);
      await expect(page.getByTestId("turn")).toHaveText("Your turn", ENEMY_TURN);
      await expect(chips(page, "spent")).toHaveCount(2);

      await goBack.getByRole("button", { name: "Go back", exact: true }).click();
      await expect(earlier.getByRole("button", { name: /^Go back: Before .* acted$/ })).toHaveCount(2);
      await expect(page).toHaveScreenshot("history-open.png", LAYOUT_ONLY);
      await earlier.getByRole("button", { name: `Go back: Before ${second} acted` }).click();
      await expect(earlier).toBeHidden();
      await expect(chips(page, "spent")).toHaveCount(1);
      await expect(chips(page, "spent")).toContainText(first);

      await page.getByRole("button", { name: "Retreat" }).click();
      const back = battle.getByRole("button", { name: "Back to my last turn" });
      await expect(back).toBeVisible(ENEMY_TURN);
      await back.click();
      await expect(battle).toHaveAttribute("data-phase", "fighting");
      await expect(back).toHaveCount(0);
      await expect(page.getByTestId("turn")).toHaveText("Your turn", ENEMY_TURN);

      await page.getByRole("button", { name: "Retreat" }).click();
      await page.getByRole("button", { name: "Count the losses" }).click(ENEMY_TURN);
      await learnFates(page, DRAWN);
      await page.getByRole("button", { name: "Statistics of this battle" }).click();
      const statistics = page.getByTestId("statistics");
      await expect(statistics.getByRole("region", { name: "Rob the toll-gate" })).toContainText("Lost against");
      await expect(statistics.locator(".tally", { hasText: "Played" })).toContainText(/[1-9]\d* (s|min)/);
      await expect(statistics.locator(".deeds > li").first()).toContainText("attacks hit");
    });
  });

  test("a fighter strikes the enemy beside it, and a wound leaves blood on the ground", async ({ page }) => {
    const battle = await openBoard(page);
    await page.getByRole("button", { name: /^Look/ }).click();
    await page.locator('[data-look="pixel-4"]').click();
    await expect(battle).toHaveAttribute("data-state", "ready", DRAWN);
    await page.getByRole("button", { name: "Set the rest down" }).click();
    await page.getByRole("button", { name: "Start the battle" }).click();
    const clean = await bloodOnGround(page);

    // The band stands still until the enemy comes to them, then strikes back, until a blow of either side has wounded.
    const line = page.getByTestId("strike-line");
    const struck = async () => ((await line.count()) > 0 ? ((await line.textContent()) ?? "") : "");
    let strikes = 0;
    for (let turn = 0; turn < MOST_TURNS && !(strikes > 0 && WOUNDED.test(await struck())); turn += 1) {
      await expect(page.getByTestId("turn")).toHaveText("Your turn", ENEMY_TURN);
      const next = chips(page, "ready").first();
      const name = (await next.locator(".chip-name").textContent()) ?? "";
      await next.click();
      await expect(chips(page, "acting")).toHaveCount(1);
      // The walk and the odds show a frame later.
      await framesDrawn(page);
      const odds = page.getByTestId("hit-chance");
      if ((await odds.count()) === 0) {
        await page.getByRole("button", { name: "End activation" }).click();
        continue;
      }
      await expect(odds.first()).toHaveText(/^\d+%$/);
      const tag = (await page.getByTestId("fighter-tag").filter({ has: odds }).first().boundingBox())!;
      await page.mouse.click(tag.x + tag.width / 2, tag.y + tag.height + CHEST_BELOW_TAG);
      // What the strike did is told once its blow has landed, and the fighter is then done for this round.
      await expect(line).toContainText(`${name} strikes`, ENEMY_TURN);
      await expect(chips(page, "acting")).toHaveCount(0, ENEMY_TURN);
      strikes += 1;
    }
    expect(strikes).toBeGreaterThan(0);
    await expect.poll(() => bloodOnGround(page), DRAWN).toBeGreaterThan(clean);
  });
});
