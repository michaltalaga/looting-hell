import type { Locator, Page } from "@playwright/test";
import { chips, FIGHT_LAYOUT_ONLY, followSign, LAYOUT_ONLY, meetTheEnemy, pauseAtEveryStop, picked, skipOpening } from "./battlePage.ts";
import { expect, test } from "./fixtures.ts";
import { expectOverLayout } from "./adminTools.ts";
import type { Box } from "./atRest.ts";
import { atRest } from "./atRest.ts";
import { chooseMission, hire, learnAll, lineUp, setOut, takeMission } from "./campPage.ts";
import { NOBODY_LOOKS } from "./dice.ts";
import { expectToFit } from "./fit.ts";
import { WHOLE } from "./inSight.ts";
import { whileStandingStill } from "./heldFrames.ts";
import { expectToWear } from "./kitWorn.ts";
import { OWN_COMPUTER, startGame } from "./newGame.ts";
import { DRAWN, TEST_IN_3D_MS } from "./patience.ts";
import { countPixels, framesDrawn, inSquaresOf, shownAs } from "./pictures.ts";
import { expectButtonsInCorners } from "./buttonPlaces.ts";
import { chooseLook, moveVeryFast } from "./optionsTray.ts";

/** The computer's whole turn, played out step by step at a couple of frames a second. */
const ENEMY_TURN = { timeout: 120_000 };
/** The page's pixels an art pixel, or a square of the picture, takes, by look. */
const PIXEL_SIZES = { drawn: 2, "pixel-2": 2, "pixel-3": 3 } as const;
/** Where to look for a free hex, in pixels to the side of the middle of a fighter's name tag and below it: three or four rows in front of them, then right beside them, as all of the band may stand round them, then one and two rows behind them, as water or a wall may run right before them. */
const HEXES_LOOKED_AT = [[0, -10], [-85, -10], [85, -10], [-60, 120], [60, 120], [-30, 160], [30, 160], [0, 185], [-85, 185], [85, 185], [-30, 235], [30, 235]] as const;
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
/** How the line under the band tells of enemies the player sees. */
const IN_SIGHT = /^\d+ enem(y|ies) in sight$/;
/** How far below its name tag a fighter's head is in that window, in pixels: whoever stands before them may hide the rest. */
const HEAD_BELOW_TAG = 20;
/** For a look at what is so already. */
const AT_ONCE = { timeout: 1_000 };
/** How far apart two fighters are who can't reach each other by hand in that window, in pixels: more than two hexes. */
const OUT_OF_ARMS_REACH = 100;

/** One of the player's fighters on the screen: their portrait, and the name over their head once they are chosen. */
interface Mine {
  readonly chip: Locator;
  readonly tag: Locator;
}

/** Where in that window the head of whoever has this name tag is. */
const headUnder = ({ x, y, width, height }: { readonly x: number; readonly y: number; readonly width: number; readonly height: number }) => ({ x: x + width / 2, y: y + height + HEAD_BELOW_TAG });

test.describe.configure({ timeout: TEST_IN_3D_MS });

async function openBoard(page: Page, { mission = "Rob the toll-gate", seed, pausing = false }: { readonly mission?: string; readonly seed?: number; readonly pausing?: boolean } = {}): Promise<Locator> {
  await startGame(page, undefined, seed);
  await chooseMission(page, mission);
  if (pausing) await pauseAtEveryStop(page);
  await setOut(page).click();
  await expect(page.getByTestId("battle-opening")).toContainText(mission, DRAWN);
  return skipOpening(page);
}

/** Clicks hexes round the fighter whose name tag is there until one takes them: something may stand on any of them, as the board is another whenever a battlefield is added. Where another of the band stood there, they are picked instead, and the fighter has to be chosen again. */
async function takeAStep(page: Page, chip: Locator, tag: Box, chooseAgain = () => chip.click()): Promise<void> {
  const before = await chip.textContent();
  for (const [aside, below] of HEXES_LOOKED_AT) {
    await page.mouse.click(tag.x + tag.width / 2 + aside, tag.y + below);
    const answered = await expect(chip).not.toHaveText(before ?? "", STEP_ANSWERED).then(() => true, () => false);
    if (!answered) continue;
    if (!((await chip.getAttribute("class")) ?? "").includes("standing-ready")) return;
    await chooseAgain();
    await expect(chip).toHaveText(before ?? "");
  }
  throw new Error("No hex round the fighter took them");
}

/** The name over a fighter's head, by the fighter's id. */
const nameTagOf = (page: Page, fighterId: string | null): Locator => page.locator(`[data-testid="fighter-tag"][data-fighter="${fighterId}"]`);

/** Opens the tool that ends the battle by hand. */
async function openEndTray(page: Page): Promise<Locator> {
  await page.getByTestId("end-battle").getByRole("button").click();
  return page.getByRole("group", { name: "End the battle" });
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

test("the muster leads into the mission: the band walks up freely until it is noticed, takes turns with the enemy at the pace chosen, and retreats to the aftermath", async ({ page }) => {
  const battle = await openBoard(page);
  await expect(battle).toHaveAttribute("data-phase", "walking");
  await expect(battle).toContainText("Rob the toll-gate");
  await expect(page.getByTestId("round")).toHaveText("Unnoticed");
  // Only whoever makes the game may end a battle as they like.
  await expect(page.getByTestId("end-battle")).toHaveCount(0);
  await expect(page.getByTestId("enemies")).toHaveText("No enemy in sight");
  const band = await page.locator(".band .tactics-chip").count();
  expect(band).toBeGreaterThan(1);
  await expect(chips(page, "waiting")).toHaveCount(band);
  await expect(picked(page)).toHaveCount(band);
  await expectButtonsInCorners(page, "a band walking freely");
  await expect(page).toHaveScreenshot("walking.png", LAYOUT_ONLY);

  await moveVeryFast(battle);

  // The way there is walked in a small window, which is drawn faster.
  const window = page.viewportSize()!;
  await page.setViewportSize(SMALL_WINDOW);
  await meetTheEnemy(page);
  await page.setViewportSize(window);
  await expect(page.getByTestId("round")).toHaveText("Round 1");
  await expect(page.getByTestId("news-line")).not.toBeEmpty();

  await expectButtonsInCorners(page, "a fight");
  // The line that says what to do leaves the board beside it to be clicked.
  expect(
    await page.locator(".battle-hint-slot").evaluate((line) => {
      const { left, bottom } = line.getBoundingClientRect();
      return document.elementFromPoint(left + 2, bottom - 2)?.localName;
    }),
  ).toBe("canvas");

  // Whoever noticed the band begins.
  await expect(page.getByTestId("turn")).toHaveText("Your turn", ENEMY_TURN);
  const first = chips(page, "ready").first();
  const name = await first.getAttribute("data-fighter");
  await first.click();
  const acting = page.locator(`.tactics-chip[data-fighter="${name}"]`);
  await expect(acting).toHaveClass(/standing-acting/);
  await takeAStep(page, acting, await atRest(nameTagOf(page, name)));
  // The walk plays out; then the fighter has either steps left, or none and their activation ended by itself.
  const walkedOn = async () => (await page.getByTestId("turn").textContent()) === "Your turn" || ((await acting.getAttribute("class")) ?? "").includes("standing-spent");
  await expect.poll(walkedOn, ENEMY_TURN).toBe(true);
  // An activation ends by itself only as they get there, so a fighter still acting once the walk has played out acts until told to stop.
  if (((await acting.getAttribute("class")) ?? "").includes("standing-acting")) await page.getByRole("button", { name: "End activation" }).click();
  await expect(acting).toHaveClass(/standing-spent/);
  await expect(page.getByTestId("turn")).toHaveText("Your turn", ENEMY_TURN);
  await expect(page).toHaveScreenshot("fighting.png", FIGHT_LAYOUT_ONLY);

  await page.getByRole("button", { name: "Retreat" }).click();
  await expect(page.getByTestId("battle-ending").getByText("Defeat", { exact: true })).toBeVisible(DRAWN);
  await page.getByTestId("banner").getByRole("button", { name: "Count the losses" }).click(DRAWN);
  const afterBattle = await learnAll(page, DRAWN);
  await expect(afterBattle).toContainText("Rob the toll-gate");
  await expect(afterBattle.locator("[data-fighter]")).toHaveCount(band);
  await afterBattle.getByRole("button", { name: "Details" }).click();
  await expect(page.getByTestId("battle-details")).toContainText("Upkeep for this mission");
});

test("the details of a fighter open over the board, as on their card in camp, and follow whoever is clicked", async ({ page }) => {
  // A mission with a house, whose floors are chosen beside the card.
  const battle = await openBoard(page, { mission: "Plunder the sunken farm" });
  const band = await picked(page).count();
  const card = (name: string) => battle.getByRole("article", { name });
  const portrait = (name: string) => page.locator(".tactics-chip").filter({ hasText: name });
  const details = page.getByRole("button", { name: "Details" });
  await details.click();
  // The leader comes first, as nobody is picked alone.
  await expect(card("Mother Geertruy")).toContainText("Frying pan, Cleaver, Breastplate");
  await expect(card("Mother Geertruy")).toContainText("Wounds");
  await expect(card("Mother Geertruy")).toContainText("Battle cry");
  await expect(card("Mother Geertruy").locator(".fighter-card-figure img")).toBeVisible(DRAWN);
  await expectToFit(page, "a fighter's details in a battle");
  await expect(battle.getByTestId("storeys").getByRole("button", { name: "Ground" })).toBeVisible();
  const floors = await atRest(battle.getByTestId("storeys"));
  const cardAt = await atRest(card("Mother Geertruy"));
  expect(floors.x + floors.width).toBeLessThan(cardAt.x);
  // The corner stays the button's.
  expect(cardAt.y + cardAt.height).toBeLessThan((await atRest(page.getByRole("button", { name: "Pause" }))).y);
  await expect(page).toHaveScreenshot("details.png", LAYOUT_ONLY);
  await page.setViewportSize(SMALL_WINDOW);

  // A right click looks at somebody without picking them; a click does both.
  await portrait("Old Trui").click({ button: "right" });
  await expect(card("Old Trui")).toContainText("Ladle");
  await expect(card("Mother Geertruy")).toHaveCount(0);
  await expect(picked(page)).toHaveCount(band);
  await portrait("Fat Mayken").click();
  await expect(card("Fat Mayken")).toContainText("Mallet");
  await expect(picked(page)).toHaveCount(1);

  // It has a picture in every look, and is still open once that has changed.
  await chooseLook(battle, "pixel-2");
  await expect(card("Fat Mayken").locator(".fighter-card-figure img")).toBeVisible(DRAWN);
  await page.keyboard.press("Escape");
  await expect(card("Fat Mayken")).toHaveCount(0);
  await details.click();
  await card("Fat Mayken").locator("..").getByRole("button", { name: "Close" }).click();
  await expect(card("Fat Mayken")).toHaveCount(0);
});

/** The board alone, without what is written and marked over it. */
const BARE_BOARD = { style: ".fighter-tag, .fighter-mark, .goal-sign { visibility: hidden }", ...DRAWN };

/** How much of a patch of the board is whole squares of this size. */
const boardInSquaresOf = async (page: Page, size: number) => inSquaresOf(page, shownAs(await page.screenshot({ clip: PATCH, ...BARE_BOARD })), size);

test("a mission is drawn in the game's look, which the options change in the middle of it, and so is what follows it", async ({ page }) => {
  const battle = await openBoard(page);
  const band = await chips(page, "waiting").count();
  // Pixel art is as many page pixels wide in any window, and a small one is drawn faster.
  await page.setViewportSize(SMALL_WINDOW);
  for (const [id, size] of Object.entries(PIXEL_SIZES)) {
    await chooseLook(battle, id);
    await expect(battle).toHaveAttribute("data-state", "ready", DRAWN);
    // The battle goes on as it was: only its look changes.
    await expect(chips(page, "waiting")).toHaveCount(band);
    // The new look is drawn a frame or two after the board reports ready, so wait for its pixels.
    await expect.poll(() => boardInSquaresOf(page, size), { message: id, timeout: DRAWN.timeout }).toBe(1);
  }

  await page.getByRole("button", { name: "Retreat" }).click();
  await page.getByTestId("banner").getByRole("button").click(DRAWN);
  const gate = page.getByTestId("after-battle").locator('[data-view="gate"]');
  await expect(gate).toHaveAttribute("data-state", "ready", DRAWN);
  const gateInSquares = async () => inSquaresOf(page, shownAs(await gate.locator("canvas").screenshot({ style: ".camp-overlay, .hud, .after-battle > :not(.after-battle-stage) { visibility: hidden }", ...DRAWN })), PIXEL_SIZES["pixel-3"]);
  await expect.poll(gateInSquares, DRAWN).toBe(1);
});

/** How many pixels of the board have the colour of blood lying on the ground in pixel art, which draws every spot in the same. */
async function bloodOnGround(page: Page): Promise<number> {
  const picture = await page.screenshot({ clip: SMALL_BOARD, ...DRAWN });
  return countPixels(page, picture, (red, green, blue) => Math.abs(red - 101) + Math.abs(green - 14) + Math.abs(blue - 17) < 6);
}

test.describe("in a small window, which is drawn faster", () => {
  test.use({ viewport: SMALL_WINDOW });

  test.describe("on the computer that serves the game", () => {
    test.use(OWN_COMPUTER);

    test("a battle is ended as picked, and what follows it shows the fates picked", async ({ page }) => {
      await openBoard(page);
      const tray = await openEndTray(page);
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
      await expect(tray).toBeInViewport(WHOLE);
      await page.mouse.move(0, 0);
      await expect(page).toHaveScreenshot("end-by-hand.png", LAYOUT_ONLY);
      await tray.getByRole("button", { name: "End the battle" }).click();

      await expect(page.getByTestId("battle-ending").getByText("Victory", { exact: true })).toBeVisible(DRAWN);
      const banner = page.getByTestId("banner");
      const leave = banner.getByRole("button", { name: "Count the losses" });
      await expect(leave).toBeVisible(DRAWN);
      await expectToWear(banner, "note-normal");
      await expectToWear(leave, "button-onward-normal");
      await leave.click();
      const afterBattle = await learnAll(page, DRAWN);
      const fates = { "Mother Geertruy": "dead", "Kaat the Sack": "scarred", "Fat Mayken": "wounded", "Old Trui": "recovered" };
      for (const [name, fate] of Object.entries(fates)) await expect(afterBattle.locator(".fate-tag").filter({ hasText: name })).toHaveAttribute("data-fate", fate, DRAWN);
      await expect(afterBattle.locator("[data-fate]")).toHaveCount(Object.keys(fates).length);
      await expect(afterBattle).toContainText("Victory");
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
        await expect(page.locator(".band .tactics-chip .chip-name")).toHaveText(["Mother Geertruy", "Kaat the Sack", "Fat Mayken"]);
        // Left before its end, it is still the last battle.
        await page.reload();
        await expect(page.getByTestId("muster-screen")).toBeVisible();
      }
    });
  });

  test("a mission is won by carrying out what the band came for, past guards who are still standing", async ({ page }) => {
    const battle = await openBoard(page, { seed: NOBODY_LOOKS, pausing: true });
    await expect(page.getByTestId("goal")).toContainText("strongbox");
    await moveVeryFast(page);
    const sign = page.getByTestId("goal-sign");
    await expect(sign).toHaveText(/strongbox/i);
    await followSign(page, () => expect(sign).toHaveText(/way out/i, AT_ONCE));
    await expect(battle).toHaveAttribute("data-phase", "walking");
    await followSign(page, () => expect(battle).toHaveAttribute("data-phase", "over", AT_ONCE));
    await expect(page.getByTestId("battle-ending").getByText("Victory", { exact: true })).toBeVisible(DRAWN);
  });

  test.describe("on the computer that serves the game", () => {
    test.use(OWN_COMPUTER);

    test("a turn, and then a retreat, are taken back, and the statistics tell of the battle as it went in the end", async ({ page }) => {
      const battle = await openBoard(page);
      const goBack = battle.getByTestId("history");
      const earlier = goBack.getByRole("group", { name: "Go back" });
      await meetTheEnemy(page);
      await expect(battle.getByTestId("fight-sign")).toBeHidden(DRAWN);
      await expectOverLayout(battle);
      const first = await passTurn(page);
      const second = await passTurn(page);
      await expect(page.getByTestId("turn")).toHaveText("Your turn", ENEMY_TURN);
      // Whether they are still standing is up to the enemy.
      const readyNamed = (name: string) => chips(page, "ready").filter({ hasText: name });
      for (const name of [first, second]) await expect(readyNamed(name), `${name} has had their turn`).toHaveCount(0);

      await goBack.getByRole("button", { name: "Go back", exact: true }).click();
      await expect(earlier.getByRole("button", { name: /^Go back: Before .* acted$/ })).toHaveCount(2);
      await expect(page).toHaveScreenshot("history-open.png", FIGHT_LAYOUT_ONLY);
      await earlier.getByRole("button", { name: `Go back: Before ${second} acted` }).click();
      await expect(earlier).toBeHidden();
      await expect(readyNamed(second), "their turn is taken back").toHaveCount(1);
      await expect(readyNamed(first), "the turn before is not").toHaveCount(0);

      await page.getByRole("button", { name: "Retreat" }).click();
      const back = battle.getByRole("button", { name: "Back to my last turn" });
      await expect(back).toBeVisible(ENEMY_TURN);
      await expectOverLayout(battle);
      const middleOf = async (thing: Locator) => {
        const { x, width } = (await thing.boundingBox())!;
        return x + width / 2;
      };
      expect(await middleOf(page.getByRole("button", { name: "Count the losses" })), "in the middle of the box").toBeCloseTo(await middleOf(page.getByTestId("banner")), 0);
      await back.click();
      await expect(battle).toHaveAttribute("data-phase", "fighting");
      await expect(back).toHaveCount(0);
      await expect(page.getByTestId("turn")).toHaveText("Your turn", ENEMY_TURN);

      await page.getByRole("button", { name: "Retreat" }).click();
      await page.getByRole("button", { name: "Count the losses" }).click(ENEMY_TURN);
      const afterBattle = await learnAll(page, DRAWN);
      await afterBattle.getByRole("button", { name: "Details" }).click();
      await page.getByRole("button", { name: "Statistics of this battle" }).click();
      const statistics = page.getByTestId("statistics");
      await expect(statistics.getByRole("region", { name: "Rob the toll-gate" })).toContainText("Lost to");
      await expect(statistics.locator(".tally", { hasText: "Played" })).toContainText(/[1-9]\d* (s|min)/);
      await expect(statistics.locator(".deeds > li").first()).toContainText("attacks hit");
    });

    test("while one fighter walks, the next is chosen and sent already, which Escape takes back, and goes once it is their turn", async ({ page }) => {
      await openBoard(page);
      await meetTheEnemy(page);
      await expect(page.getByTestId("turn")).toHaveText("Your turn", ENEMY_TURN);
      // Where one is seen, once the view stays where it is as they are chosen.
      const choose = async ({ chip, tag }: Mine) => {
        await chip.click();
        return atRest(tag);
      };
      // Two who have nobody to strike from where they stand, so that a click beside them can only send them there.
      const free: Mine[] = [];
      for (const id of await chips(page, "ready").evaluateAll((all) => all.map((chip) => chip.getAttribute("data-fighter")))) {
        const mine = { chip: page.locator(`.tactics-chip[data-fighter="${id}"]`), tag: nameTagOf(page, id) };
        await choose(mine);
        if ((await page.getByTestId("hit-chance").count()) === 0) free.push(mine);
        if (free.length === 2) break;
      }
      const [first, second] = free as [Mine, Mine];
      let [firstAt, secondAt] = [await choose(first), await choose(second)];
      await expect.poll(async () => {
        const [before, now] = [firstAt, await choose(first)];
        firstAt = now;
        if (before.x === now.x && before.y === now.y) return true;
        secondAt = await choose(second);
        return false;
      }, DRAWN).toBe(true);

      const endActivation = page.getByRole("button", { name: "End activation" });
      const hint = page.getByTestId("hint");
      await whileStandingStill(page, async () => {
        await takeAStep(page, first.chip, firstAt);
        await expect(page.getByTestId("turn")).toHaveText("Watch them move");
        await endActivation.click();
        await expect(first.chip).toHaveClass(/standing-underWay/);
        await second.chip.click();
        await expect(second.chip).toHaveClass(/standing-acting/);
        await endActivation.click();
        await expect(second.chip).toHaveClass(/standing-ordered/);
        await expect(page).toHaveScreenshot("ordered-ahead.png", FIGHT_LAYOUT_ONLY);
        // All of it is taken back, that the first one's turn ends there too.
        await page.keyboard.press("Escape");
        await expect(first.chip).toHaveClass(/standing-acting/);
        await expect(second.chip).toHaveClass(/standing-ready/);
        await endActivation.click();
        await second.chip.click();
        await takeAStep(page, second.chip, secondAt, async () => {
          // A click on the one walking took their orders back, so their turn is to end once more.
          if (((await first.chip.getAttribute("class")) ?? "").includes("standing-acting")) await endActivation.click();
          await second.chip.click();
        });
        await expect(first.chip).toHaveClass(/standing-underWay/);
      });

      // They set off with nothing more clicked. Only what nobody could reckon with, as an enemy come in sight or a blow, has the player think again, and says so.
      const isCalledOff = async () => ((await hint.textContent()) ?? "").includes("called off");
      const hasActed = async ({ chip }: Mine) => ((await chip.getAttribute("class")) ?? "").includes("standing-spent");
      await expect.poll(async () => (await isCalledOff()) || (await hasActed(first)), ENEMY_TURN).toBe(true);
      await expect(page.getByTestId("turn")).toHaveText("Your turn", ENEMY_TURN);
      // Whoever's way an enemy stepped into is still the one chosen, and has gone nowhere.
      if (await isCalledOff()) return expect(second.chip).toHaveClass(/standing-(ready|acting)/);
      // Their walk may have used up their turn, or left them steps, or an enemy to strike, until they are told that they are done.
      await expect(second.chip).toHaveClass(/standing-(acting|spent)/);
      if (((await second.chip.getAttribute("class")) ?? "").includes("standing-acting")) await page.keyboard.press("Space");
      await expect(second.chip).toHaveClass(/standing-spent/, ENEMY_TURN);
    });

    test("an archer hired in the camp shoots an enemy from afar", async ({ page }) => {
      await startGame(page);
      await hire(page, "Archer");
      await page.keyboard.press("Escape");
      await expect(page.getByRole("article", { name: "Hire" })).toBeHidden();
      await chooseMission(page);
      await setOut(page).click();
      await moveVeryFast(await skipOpening(page));
      await meetTheEnemy(page);

      // The archer acts first in every round and the others stand still, until the archer sees an enemy who isn't beside them.
      const archer = page.locator('.tactics-chip[title*="Bow"]');
      const odds = page.getByTestId("hit-chance");
      const tags = page.getByTestId("fighter-tag");
      let shot = false;
      for (let turn = 0; turn < MOST_TURNS && !shot; turn += 1) {
        await expect(page.getByTestId("turn")).toHaveText("Your turn", ENEMY_TURN);
        if ((await archer.and(chips(page, "ready")).count()) === 0) {
          await passTurn(page);
          continue;
        }
        await archer.click();
        await expect(archer.and(chips(page, "acting"))).toHaveCount(1);
        await framesDrawn(page);
        const shooter = headUnder(await atRest(tags.filter({ hasNot: odds }).filter({ hasText: (await archer.locator(".chip-name").textContent()) ?? "" })));
        const enemies = await Promise.all((await tags.filter({ has: odds }).all()).map(async (tag) => ({ id: await tag.getAttribute("data-fighter"), box: await tag.boundingBox() })));
        const aimedAt = enemies.find(({ box }) => box && Math.hypot(headUnder(box).x - shooter.x, headUnder(box).y - shooter.y) > OUT_OF_ARMS_REACH);
        if (!aimedAt) {
          await page.getByRole("button", { name: "End activation" }).click();
          continue;
        }
        // Their portrait takes the view to them, clear of the panels.
        await page.locator(`.tactics-chip[data-fighter="${aimedAt.id}"]`).click();
        const head = headUnder(await atRest(nameTagOf(page, aimedAt.id)));
        await page.mouse.click(head.x, head.y);
        await expect(page.getByTestId("news-line")).toContainText("Bow", ENEMY_TURN);
        await expect(chips(page, "acting")).toHaveCount(0, ENEMY_TURN);
        shot = true;
      }
      expect(shot).toBe(true);
    });

    test("a fighter strikes the enemy beside it, a wound leaves blood on the ground, and the enemies in sight stay as the last of the band falls", async ({ page }) => {
      const battle = await openBoard(page);
      await chooseLook(battle, "pixel-3");
      await expect(battle).toHaveAttribute("data-state", "ready", DRAWN);
      await meetTheEnemy(page);
      const clean = await bloodOnGround(page);

      // The band stands still until the enemy comes to them, then strikes back, until a blow of either side has wounded and
      // its blood is in sight: the view goes along with whoever acts, so it may leave the first blood behind.
      const line = page.getByTestId("news-line");
      const struck = async () => ((await line.count()) > 0 ? ((await line.textContent()) ?? "") : "");
      let [strikes, wounded, blood] = [0, false, clean];
      const look = async () => {
        wounded ||= WOUNDED.test(await struck());
        if (wounded) blood = await bloodOnGround(page);
      };
      for (let turn = 0; turn < MOST_TURNS && !(strikes > 0 && blood > clean); turn += 1) {
        await expect(page.getByTestId("turn")).toHaveText("Your turn", ENEMY_TURN);
        const next = chips(page, "ready").first();
        const name = (await next.locator(".chip-name").textContent()) ?? "";
        await next.click();
        await expect(chips(page, "acting")).toHaveCount(1);
        // The walk and the odds show a frame later.
        await framesDrawn(page);
        const odds = page.getByTestId("hit-chance");
        if ((await odds.count()) === 0) {
          await look();
          await page.getByRole("button", { name: "End activation" }).click();
          continue;
        }
        await expect(odds.first()).toHaveText(/^\d+%$/);
        const tag = await atRest(page.getByTestId("fighter-tag").filter({ has: odds }).first());
        const head = headUnder(tag);
        await page.mouse.click(head.x, head.y);
        // What the strike did is told once its blow has landed, and the fighter is then done for this round.
        await expect(line).toContainText(`${name} strikes`, ENEMY_TURN);
        await expect(chips(page, "acting")).toHaveCount(0, ENEMY_TURN);
        strikes += 1;
        await look();
      }
      expect(strikes).toBeGreaterThan(0);
      expect(blood).toBeGreaterThan(clean);

      // The battle waits while its end is picked, so nobody comes or goes meanwhile.
      const tray = await openEndTray(page);
      const enemies = (await page.getByTestId("enemies").textContent()) ?? "";
      expect(enemies).toMatch(IN_SIGHT);
      await tray.getByRole("button", { name: "Defeat" }).click();
      for (const fighter of await tray.locator("[data-fighter]").all()) {
        await fighter.click();
        await tray.getByRole("button", { name: "Left to the dice", exact: true }).click();
        await expect(fighter).toContainText("Left to the dice");
      }
      await tray.getByRole("button", { name: "End the battle" }).click();
      await expect(battle).toHaveAttribute("data-phase", "over");
      await expect(chips(page, "down")).toHaveCount(await page.locator(".band .tactics-chip").count());
      await expect(page.getByTestId("battle-ending").getByText("Defeat", { exact: true })).toBeVisible(DRAWN);
      await expect(page.getByTestId("enemies")).toHaveText(enemies);
    });
  });
});
