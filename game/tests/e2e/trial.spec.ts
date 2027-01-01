import type { Locator, Page } from "@playwright/test";
import { atRest, type Box } from "./atRest.ts";
import { boardCursor, chips, endButton, ENEMY_TURN, expectToAim, FIGHT_LAYOUT_ONLY, followSign, LAYOUT_ONLY, meetTheEnemy, picked, skipOpening, strikeAllTurn } from "./battlePage.ts";
import { expectButtonsInCorners } from "./buttonPlaces.ts";
import { DUEL_WON } from "./dice.ts";
import { expectDragToTakeNothing } from "./dragging.ts";
import { expect, test } from "./fixtures.ts";
import { WHOLE } from "./inSight.ts";
import { expectToWear } from "./kitWorn.ts";
import { listenTo, UNHEARD } from "./listener.ts";
import { moveVeryFast, openOptions } from "./optionsTray.ts";
import { expectOwnFonts } from "./ownFonts.ts";
import { DRAWN, TEST_IN_3D_MS } from "./patience.ts";
import { PERSONS_BROWSER } from "./personsBrowser.ts";
import { brightnessOf, countPixels, expectPicturesShown, framesDrawn } from "./pictures.ts";
import { expectReadable } from "./readable.ts";
import { whereToWalk } from "./whereToWalk.ts";

/** The same battlefield every time. */
const SEED = "seed=3";
/** How many fighters a side the page opens with, and the next size it offers. */
const OPENING_BAND = 14;
const BIGGER_BAND = 20;
/** Turns the player takes at most until one of two has fallen. */
const MOST_TURNS = 20;
/** The place with a gate to break down, and one against one there who are so unequal that it is soon over. */
const BEFORE_THE_GATE = "&place=before-the-gate&first=leader&against=looter";
/** The same place with nobody before the gate, and that one behind it. */
const BEHIND_THE_GATE = `&fighters=1${BEFORE_THE_GATE}&behind=1`;
/** How many places it offers. */
const PLACES = 8;
const PHONE = { width: 412, height: 839 };
const PHONE_ON_ITS_SIDE = { width: 863, height: 360 };
/** What a player must be able to see and tap at once, whatever the screen. */
const CONTROLS = [".options-toggle", ".battle-bar > .button:last-of-type", ".ways .button", "[aria-label='Fighters a side']", "[aria-label='How fighters move']", ".moods", "[data-testid=place-picker] button", "[data-testid=frame-rate]", ".battle-hint", ".tactics .side-slot.first", ".tactics .side-slot.last"];
/** How far a fighter near the middle of the screen moves, in pixels, once the view has gone elsewhere for sure; as it is dragged to one side they go up or down by no more. */
const VIEW_MOVED = 50;
/** How far the mouse drags the board, and its wheel turns to go nearer, in pixels. */
const DRAG = 250;
/** One push of the wheel toward the player, with Ctrl held a floor up in a house, in the pixels it reports. */
const WHEEL_PUSH = 100;
/** How much more of one of red, green and blue than of the others makes a pixel clearly that colour, from 0 to 255; and at least how many pixels of the small board turn green once the free hexes are lit. */
const CLEARLY = 25;
const LIT_GROUND = 20_000;
/** How many times as red as green and as blue a closed hex is at least when lit, which neither the brown ground nor the yellow light at the band's feet ever is, and pixels that must turn so. */
const LIT_RED = 2.5;
const LIT_CLOSED = 300;
/** How far off somebody is sent at least who is to be seen on their way, in pixels of the small window. */
const FAR_ENOUGH = 150;
/** The same for ground that a guard in sight watches, whose tint is thinner, and which is no more green than blue, unlike the molten rock round the board. How much of it is in the window is up to which way they look: some 10,000 pixels or more, or a tenth of that round one who has their back to the band. */
const WATCHED_RED = 1.45;
const NOT_ORANGE = 1.2;
const LIT_WATCHED = 700;
/** The ring on the ground the mouse points at is nearly white with a touch of blue: how bright its green is at least, from 0 to 255. How far round the mouse it is looked for in the small window, in pixels, and how many of them must be its at least. */
const BORDER_GREEN = 150;
const ROUND_THE_MOUSE = 60;
const BORDER_SHOWN = 40;
/** How far down from the tag over somebody's head the mouse goes at a time to be on them, in pixels, and how much brighter they are at least while it is. */
const DOWN_THEM = 8;
/** How far below the tag a figure reaches at most, in pixels: the search starts again from the tag beyond it. */
const FIGURE_REACH = 160;
const LIT_FIGHTER = 1.1;
/** A battlefield with a guard who comes in sight a few steps up the field, and a click that sends the band there in the small window. */
const GUARD = { seed: "seed=2", ahead: { x: 600, y: 150 } };
/** The tag over an enemy's head: some of the band go by the same names. */
const ENEMY_TAG = "[data-testid=fighter-tag][data-fighter^=rival]";
/** Pictures of the board without the tags over people's heads, which may lie over what is looked at. */
const WITHOUT_TAGS = ".view-overlay > :not(.coverings) { visibility: hidden; }";
/** How far beside the middle of what the panels leave clear somebody the view goes to may stand, as a share of its width: whoever is nearer to the viewer than what is in the picture's own middle stands a little further out. */
const NEAR_MIDDLE = 0.05;
/** A box drawn round the first of the band and whoever stands beside them, from the tag over their head, and how far ahead of it they are sent, in pixels. */
const BOX = { aside: 200, above: 20, below: 160 };
const AHEAD = 180;
/** A window with few pixels to draw, and the part of it where only the board shows. */
const SMALL_WINDOW = { width: 960, height: 540 };
const SMALL_BOARD = { x: 290, y: 120, width: 670, height: 330 };
/** The part of it between the panels at its sides and under the board's far edge: beyond both hell's sky drifts, which is as red as lit ground. */
const BETWEEN_PANELS = { ...SMALL_BOARD, y: 180, width: 380, height: 270 };
/** How far under the end of its sign's stalk the middle of a large find is, even of a low one such as a chest, in pixels. */
const BELOW_STALK = 27;
/** A battlefield with a farmhouse of several floors right before the band, where the board is taken hold of, and which spot the tag over the first of the band is dragged towards to bring the house into that window, wherever the view had her, and where it then is there: all of it, a part of its front clear of buttons, and of the tag over whoever is inside, with the floor of its ground floor behind, clicks that land on that floor and on the one above, and some of the ground beside the house. In the second battlefield the house there has things to take along on its ground floor, a chest of coins among them. Others once what stands in open country changes. */
const HOUSE = { seed: "seed=1", withFinds: "seed=143", grip: { x: 500, y: 150 }, towards: { x: 642, y: 498 }, all: { x: 330, y: 40, width: 460, height: 410 }, front: { x: 465, y: 215, width: 60, height: 60 }, inside: { x: 620, y: 190 }, upstairs: { x: 600, y: 180 }, beside: { x: 290, y: 300, width: 60, height: 100 } };
/** How much darker the floor of a house is than its front, as a share of its brightness, and where the ground is than itself while a cellar is shown. */
const FLOOR_DARKER = 0.75;
const UNDER_THE_GROUND = 0.5;
/** How far a weapon's icon may stick out over its corner of a portrait, in pixels, and how much of the portrait it covers at most, as a share of its width. */
const OVER_THE_CORNER = 3;
const FACE_LEFT_FREE = 0.55;
/** The time between the frames of a battle's opening, and how many of them its titles take to land, or its splash to fade. */
const FRAME_MS = 100;
const TITLE_LANDED = 8;
/** How long a control may take to be measured: a wrong name then fails at once, not when the whole test runs out. */
const MEASURED = { timeout: 15_000 };

test.describe.configure({ timeout: TEST_IN_3D_MS });

async function openTrial(page: Page, options = "", seed = SEED): Promise<Locator> {
  await page.goto(`/trial?${seed}${options}`);
  return skipOpening(page);
}

/**
 * Which of the controls run off the screen or lie over one another, however many enemies are in sight: as that goes by how far
 * the band got before it was noticed, their row is filled for as long as the look takes.
 */
async function clashes(page: Page): Promise<readonly string[]> {
  const { width, height } = page.viewportSize()!;
  const boxes = await page.evaluate(({ names, most }) => {
    const row = document.querySelector(".enemies .portraits");
    const [one, more] = [row?.firstElementChild, Math.max(0, most - (row?.childElementCount ?? 0))];
    const others = one ? Array.from({ length: more }, () => one.cloneNode(true) as Element) : [];
    row?.append(...others);
    const measured = names.map((name) => {
      const { x, y, width, height } = document.querySelector(name)!.getBoundingClientRect();
      return { name, box: { x, y, width, height } };
    });
    for (const other of others) other.remove();
    return measured;
  }, { names: CONTROLS, most: OPENING_BAND });
  const cutOff = boxes.filter(({ box }) => box.x < 0 || box.y < 0 || box.x + box.width > width || box.y + box.height > height).map(({ name }) => `${name} is cut off`);
  const over = boxes.flatMap(({ name, box }, index) =>
    boxes.slice(index + 1)
      .filter((other) => box.x < other.box.x + other.box.width && other.box.x < box.x + box.width && box.y < other.box.y + other.box.height && other.box.y < box.y + box.height)
      .map((other) => `${name} lies over ${other.name}`)
  );
  return [...cutOff, ...over];
}

/** Picks the first of the band alone, who comes in at its middle, near the middle of the screen: gives the tag over their head, which whoever the mouse comes to rest on has too. */
async function tagOfMiddle(page: Page): Promise<Locator> {
  const portrait = chips(page, "waiting").first();
  const chosen = await portrait.getAttribute("data-fighter");
  await portrait.click();
  const tag = page.locator(`[data-testid="fighter-tag"][data-fighter="${chosen}"]`);
  await expect(tag).toBeVisible();
  return tag;
}

interface Spot {
  readonly x: number;
  readonly y: number;
}

/** The middle of something known to show: a page busy drawing on the CPU can take longer to answer than `MEASURED`. */
async function middleOf(shown: Locator): Promise<Spot> {
  return centreOf((await shown.boundingBox(DRAWN))!);
}

const centreOf = ({ x, y, width, height }: Box): Spot => ({ x: x + width / 2, y: y + height / 2 });

const apart = (one: Spot, other: Spot): number => Math.hypot(one.x - other.x, one.y - other.y);

/** Holds a camera key down until what is shown has moved further than this: held for a set time, it could go down and up between two frames of a slow machine, and be missed. */
async function holdUntilMoved(page: Page, key: string, shown: Locator, distance: number): Promise<void> {
  const from = await middleOf(shown);
  await page.keyboard.down(key);
  await expect.poll(async () => apart(await middleOf(shown), from), DRAWN).toBeGreaterThan(distance);
  await page.keyboard.up(key);
}

/** Where what is shown comes to rest: the camera glides on after its keys are up, drawing slowly, and a tag follows it a frame behind. */
async function whereItStops(page: Page, shown: Locator): Promise<Spot> {
  await framesDrawn(page);
  return centreOf(await atRest(shown));
}

/** Drags the board by so many pixels, with a button of the mouse, from the spot given. */
async function dragBoard(page: Page, from: Spot, by: Spot, button: "left" | "right" = "left"): Promise<void> {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down({ button });
  await page.mouse.move(from.x + by.x, from.y + by.y, { steps: 10 });
  await page.mouse.up({ button });
}

/** Checks that all of this shows within the screen. */
async function expectOnScreen(page: Page, shown: Locator): Promise<void> {
  const { width, height } = page.viewportSize()!;
  const box = (await shown.boundingBox(MEASURED))!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(width);
  expect(box.y + box.height).toBeLessThanOrEqual(height);
}

/** The first weapon of each of the band's fighters is in the lower left corner of their portrait, the second in the lower right one, and between them there is room for the face; tells how many each has. */
async function weaponsInCorners(page: Page): Promise<readonly number[]> {
  const portraits = page.locator(".band .portrait");
  await expectPicturesShown(portraits.locator(".weapon-icon img"));
  const seen = await portraits.evaluateAll((all) =>
    all.map((portrait) => {
      const room = portrait.getBoundingClientRect();
      const icons = [...portrait.querySelectorAll(".weapon-icon")].map((icon) => icon.getBoundingClientRect());
      return icons.map(({ left, right, bottom, width }, index) => ({ off: Math.max(Math.abs(index === 0 ? left - room.left : right - room.right), Math.abs(bottom - room.bottom)), share: width / room.width }));
    })
  );
  for (const { off, share } of seen.flat()) {
    expect(off).toBeLessThanOrEqual(OVER_THE_CORNER);
    expect(share).toBeLessThanOrEqual(FACE_LEFT_FREE);
  }
  return seen.map((icons) => icons.length);
}

test("the trial battle opens with its frame rate shown and no choice of looks, is fought, and leads to another", async ({ page }) => {
  const battle = await openTrial(page);
  await expect(page.getByTestId("frame-rate")).toContainText("FPS");
  await expect(page.getByRole("button", { name: /^Look/ })).toHaveCount(0);
  await expect(chips(page, "waiting")).toHaveCount(OPENING_BAND);
  await expect.poll(() => clashes(page)).toEqual([]);
  // One weapon or two, and nobody without: a hellhound's are its jaws.
  expect(new Set(await weaponsInCorners(page))).toEqual(new Set([1, 2]));
  await expect(page).toHaveScreenshot("trial-desktop.png", LAYOUT_ONLY);

  await meetTheEnemy(page);
  await expect(page.getByTestId("turn")).toHaveText("Your turn", ENEMY_TURN);
  await chips(page, "ready").first().click();
  await endButton(page).click();
  await expect(chips(page, "spent")).toHaveCount(1);
  await expect(page.getByTestId("turn")).toHaveText("Your turn", ENEMY_TURN);

  await page.getByRole("button", { name: "Retreat" }).click();
  await page.getByTestId("banner").getByRole("button", { name: "Fight again" }).click();
  await expect(battle).toHaveAttribute("data-phase", "walking", DRAWN);
  await expect(chips(page, "waiting")).toHaveCount(OPENING_BAND);
});

/** One against one, until either has fallen: says whether the player's fighter won, whose field it is then. Who falls upon whom, and where, is up to the machine's speed, and so is whose the dice are. */
async function winsTheDuel(page: Page, dice: number, place = ""): Promise<boolean> {
  await openTrial(page, `&fighters=1${place}`, `seed=${dice}`);
  const won = page.getByTestId("round").filter({ hasText: "The field is yours" });
  await moveVeryFast(page);
  await expect(won).toHaveCount(0);
  const lost = page.getByRole("dialog", { name: "Defeat" });
  // While a blow is on its way it is nobody's turn, and it may be the last one.
  const next = page.getByTestId("turn").filter({ hasText: "Your turn" }).or(won).or(lost);
  await meetTheEnemy(page);
  for (let turn = 0; turn < MOST_TURNS; turn += 1) {
    await expect(next).toBeVisible(ENEMY_TURN);
    if (await won.isVisible()) return true;
    if (await lost.isVisible()) return false;
    await strikeAllTurn(page);
  }
  throw new Error("The duel never ends.");
}

test.describe("one against one, in a small window", () => {
  test.use({ viewport: SMALL_WINDOW });

  test("with nobody of the enemy left, the field is the player's to walk about on until they press the button that finishes the mission", async ({ page }) => {
    // Two duels in three are won, and one takes a slow machine two minutes: there is time for four.
    test.setTimeout(2 * TEST_IN_3D_MS);
    const battle = page.getByTestId("hex-battle");
    const finish = page.getByRole("button", { name: "Finish the mission" });
    let dice = DUEL_WON;
    while (!(await winsTheDuel(page, dice))) dice += 1;
    await expect(battle).toHaveAttribute("data-phase", "walking");
    await expect(page.getByTestId("round")).toHaveText("The field is yours");
    for (const name of ["Retreat", "Pause", "End activation"]) await expect(page.getByRole("button", { name })).toHaveCount(0);
    await expectToWear(finish, "button-onward-normal");
    await expectButtonsInCorners(page, "a field with nobody of the enemy left");
    await expectOwnFonts(page, "a field with nobody of the enemy left");
    await expect(page.getByTestId("walking-sign")).toBeHidden(DRAWN);
    await expect(page).toHaveScreenshot("field-taken.png", FIGHT_LAYOUT_ONLY);

    const { x, y } = await whereToWalk(page, await tagOfMiddle(page), FAR_ENOUGH);
    await page.mouse.click(x, y);
    await expect(chips(page, "underWay")).toHaveCount(1, DRAWN);
    await expect(chips(page, "waiting")).toHaveCount(1, ENEMY_TURN);
    await expect(battle).toHaveAttribute("data-phase", "walking");

    await finish.click();
    await expect(page.getByTestId("battle-ending").getByText("Victory", { exact: true })).toBeVisible(DRAWN);
    await expect(finish).toBeHidden();
    await expect(page.getByTestId("banner").getByRole("button", { name: "Fight again" })).toBeVisible(DRAWN);
  });

  test("the gate of Hell stands shut, and with its guard out of the way is broken down by a click on it, which wins the battle", async ({ page }) => {
    test.setTimeout(2 * TEST_IN_3D_MS);
    const battle = page.getByTestId("hex-battle");
    let dice = DUEL_WON;
    while (!(await winsTheDuel(page, dice, BEFORE_THE_GATE))) dice += 1;
    // Nobody is left, and yet there is something to do there.
    await expect(page.getByTestId("goal")).toContainText("the gate of Hell");
    await expect(page.getByRole("button", { name: "Finish the mission" })).toHaveCount(0);
    const sign = page.getByTestId("goal-sign");
    const stillHolds = () => sign.locator(".wound-fill").evaluateAll(([bar]) => Number((bar as HTMLElement | undefined)?.style.getPropertyValue("--left") ?? 0));
    expect(await stillHolds()).toBe(1);

    await followSign(page, () => expect.poll(stillHolds, ENEMY_TURN).toBeLessThan(1));
    await expect(battle).toHaveAttribute("data-phase", "over", ENEMY_TURN);
    await expect(page.getByTestId("battle-ending").getByText("Victory", { exact: true })).toBeVisible(DRAWN);
    await expect(page.getByTestId("banner")).toContainText("The gate of Hell is broken down.", DRAWN);
  });

  test("whoever is behind the gate of Hell comes out of its small door once it is struck, and the player is the first to act", async ({ page }) => {
    const battle = await openTrial(page, BEHIND_THE_GATE);
    await moveVeryFast(page);
    await expect(page.getByTestId("enemies")).toHaveText("No enemy in sight");
    await followSign(page, () => expect(battle).toHaveAttribute("data-phase", "fighting", ENEMY_TURN));
    await expect(page.getByTestId("enemies")).toContainText("1 enemy in sight", DRAWN);
    await expect(page.getByTestId("turn").filter({ hasText: "Your turn" })).toBeVisible(ENEMY_TURN);
  });
});

test.describe("frame by frame, on a clock of its own", () => {
  // The test's clock hands out the frames, each once the last was asked for.
  test.use({ framesPerSecond: null, viewport: SMALL_WINDOW });

  /** Opens the trial with its clock stopped. */
  const openFrozen = async (page: Page): Promise<Locator> => {
    await page.clock.install({ time: 0 });
    await page.clock.pauseAt(1);
    await page.goto(`/trial?${SEED}`);
    const battle = page.getByTestId("hex-battle");
    await expect(battle).toHaveAttribute("data-opening", "waiting", DRAWN);
    return battle;
  };
  const playOn = async (page: Page, frames: number) => {
    for (let frame = 0; frame < frames; frame += 1) await page.clock.fastForward(FRAME_MS);
  };
  /** Plays on until the battle's opening or its ending has come to this stage. */
  const playedTo = (page: Page, part: "data-opening" | "data-ending", stage: string) =>
    expect.poll(async () => {
      await playOn(page, 1);
      return page.getByTestId("hex-battle").getAttribute(part);
    }, { ...DRAWN, intervals: [FRAME_MS] }).toBe(stage);

  test("a battle opens with the place's name over the whole field, then flies down to the band, and hands the board over", async ({ page }) => {
    const battle = await openFrozen(page);
    const place = page.locator('[data-title="place"]');

    await expect(page.locator(".trial-choices")).toBeHidden();
    await playedTo(page, "data-opening", "field");
    await expect(battle).toHaveAttribute("data-state", "ready");
    await playOn(page, TITLE_LANDED);
    await expect(place).toHaveCSS("opacity", "1");
    await expect(place).toContainText("Cottages");
    await expect(place.getByRole("heading")).toBeInViewport(WHOLE);
    await expectOwnFonts(page, "a battle's opening");
    await expect(page).toHaveScreenshot("opening-field.png", LAYOUT_ONLY);

    await playedTo(page, "data-opening", "landing");
    // The name stays up as the camera comes down.
    await expect(place).toBeVisible();

    await playedTo(page, "data-opening", "over");
    await playOn(page, TITLE_LANDED);
    await expect(page.getByTestId("battle-opening")).toHaveCount(0);
    await expect(page.locator(".trial-choices")).toBeVisible();
    await expect(chips(page, "waiting")).toHaveCount(OPENING_BAND);
  });

  test("a battle ends with a splash that says how, before it can be left, and the field goes dark as it is", async ({ page }) => {
    const battle = await openFrozen(page);
    await page.keyboard.press("Escape");
    await playedTo(page, "data-opening", "over");
    await playOn(page, TITLE_LANDED);
    await page.getByRole("button", { name: "Retreat" }).click();

    await expect(battle).toHaveAttribute("data-ending", "title");
    const leave = page.getByRole("button", { name: "Fight again" });
    await expect(leave).toBeHidden();
    await expect(page.getByRole("button", { name: "Pause" })).toBeHidden();
    await playedTo(page, "data-ending", "told");
    await expectPicturesShown(page.locator(".splash-lettering img"));
    await expectOnScreen(page, page.getByTestId("battle-ending").getByText("Defeat", { exact: true }));
    await expectOnScreen(page, page.getByTestId("banner"));
    await expectToWear(page.getByTestId("banner"), "note-normal");
    await expectToWear(leave, "button-onward-normal");
    await expectOwnFonts(page, "a battle's end");
    await expect(page).toHaveScreenshot("ending-defeat.png", LAYOUT_ONLY);

    await leave.click();
    await expect(battle).toHaveAttribute("data-ending", "told");
    await playOn(page, TITLE_LANDED);
    await expect(battle).toHaveAttribute("data-opening", "waiting", DRAWN);
  });
});

test("a click skips a battle's opening", async ({ page }) => {
  await page.goto(`/trial?${SEED}`);
  const battle = page.getByTestId("hex-battle");
  await expect(battle).toHaveAttribute("data-opening", "field", DRAWN);
  await page.getByTestId("battle-opening").click();
  await expect(battle).toHaveAttribute("data-opening", "over", DRAWN);
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
});

test.describe("in a person's browser", () => {
  test.use(PERSONS_BROWSER);

  test("a battle is heard: its music, an order given and how a fight begins, as loud as the options in its bar say", async ({ page }) => {
    const listener = await listenTo(page, { asPerson: true });
    await openTrial(page, "&mood=bright");
    const kinds = () => [...listener.files].map((file) => file.replace(/-\d+$/, ""));
    // Looked at before the way to the enemy, which may take longer than a piece lasts: the next one follows it then.
    await expect.poll(() => kinds().filter((kind) => kind.startsWith("music-battle")), DRAWN).toHaveLength(1);
    await meetTheEnemy(page);
    await expect.poll(kinds, DRAWN).toEqual(expect.arrayContaining(["ambience-wind", "click", "order", "war-cry"]));
    await expect.poll(() => listener.loudness(), DRAWN).toBeGreaterThan(UNHEARD);

    await openOptions(page);
    await page.getByRole("slider", { name: "Master volume" }).fill("0");
    await expect.poll(() => listener.loudness(), DRAWN).toBeLessThan(UNHEARD);

    expect(kinds()).not.toContain("music-defeat");
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Retreat" }).click();
    await expect.poll(kinds, DRAWN).toContain("music-defeat");
  });
});

test("in open country the band is walked about before anybody is met: by ones, by several and by all, and a pause stops them", async ({ page }) => {
  const battle = await openTrial(page, "&place=open-country&mood=bright");
  await expect(page.getByRole("button", { name: /^Place/ })).toContainText("Open country");
  await expect(picked(page)).toHaveCount(OPENING_BAND);
  await expect(page.getByRole("button", { name: "Pick all" })).toBeDisabled();

  // Everybody has a portrait: a click picks one, Tab the next and with Shift the one before, a double click brings one into the middle.
  const portraits = page.locator(".band .tactics-chip");
  await expectPicturesShown(portraits.locator("img"));
  await expect(portraits.locator(".portrait > img")).toHaveCount(OPENING_BAND);
  await tagOfMiddle(page);
  for (const [key, index] of [["Tab", 1], ["Shift+Tab", 0], ["Shift+Tab", OPENING_BAND - 1]] as const) {
    await page.keyboard.press(key);
    await expect(picked(page)).toHaveCount(1);
    await expect(portraits.nth(index)).toHaveAttribute("aria-pressed", "true");
  }
  // Another click on the portrait keeps them picked. Escape lets them go, and so does the right button pressed on the board without a drag.
  const board = (await page.getByTestId("battlefield").boundingBox(DRAWN))!;
  const lettingGo = [() => page.keyboard.press("Escape"), () => page.mouse.click(board.x + board.width / 2, board.y + board.height / 2, { button: "right" })];
  for (const letGo of lettingGo) {
    await portraits.last().click();
    await expect(picked(page)).toHaveCount(1);
    await letGo();
    await expect(picked(page)).toHaveCount(0);
    await expect(page.getByTestId("hint")).toContainText("pick them");
  }
  // The view goes to somebody asked for: they stand in the middle of what the portraits leave free of the board.
  const band = (await page.locator(".side-panel.band").boundingBox(DRAWN))!;
  await portraits.last().dblclick();
  const clear = { from: band.x + band.width, to: board.x + board.width };
  const share = ((await whereItStops(page, page.getByTestId("fighter-tag"))).x - clear.from) / (clear.to - clear.from);
  expect(Math.abs(share - 1 / 2)).toBeLessThanOrEqual(NEAR_MIDDLE);

  // One, then one more, then those in a box drawn round some of them, then all.
  await portraits.first().dblclick();
  const tag = await whereItStops(page, await tagOfMiddle(page));
  await expect(picked(page)).toHaveCount(1);
  await portraits.nth(1).click({ modifiers: ["Shift"] });
  await expect(picked(page)).toHaveCount(2);
  await page.keyboard.press("Control+a");
  await expect(picked(page)).toHaveCount(OPENING_BAND);
  await page.keyboard.down("Shift");
  await page.mouse.move(tag.x - BOX.aside, tag.y - BOX.above);
  await page.mouse.down();
  await page.mouse.move(tag.x + BOX.aside, tag.y + BOX.below, { steps: 5 });
  await expect(page.getByTestId("pick-box")).toBeVisible();
  await page.mouse.up();
  await page.keyboard.up("Shift");
  await expect(page.getByTestId("pick-box")).toBeHidden();
  const boxed = await picked(page).count();
  expect(boxed).toBeGreaterThan(1);
  expect(boxed).toBeLessThan(OPENING_BAND);

  // Paused, only they are sent off, and nobody sets out before time goes on.
  await page.getByRole("button", { name: "Pause" }).click();
  await expect(page.getByTestId("turn")).toHaveText("Paused");
  await page.mouse.click(tag.x, tag.y - AHEAD);
  await expect(chips(page, "underWay")).toHaveCount(boxed);
  await portraits.first().click();
  expect(apart(await whereItStops(page, page.getByTestId("fighter-tag")), tag)).toBeLessThanOrEqual(1);
  await page.getByRole("button", { name: "Go on" }).click();
  await expect(chips(page, "waiting")).toHaveCount(OPENING_BAND, ENEMY_TURN);
  await expect(battle).toHaveAttribute("data-phase", "walking");
  await expect(page.getByTestId("enemies")).toHaveText("No enemy in sight");
});

test("a bigger battle is chosen from the page", async ({ page }) => {
  await openTrial(page);
  await page.getByRole("link", { name: String(BIGGER_BAND) }).click();
  await expect(page).toHaveURL(new RegExp(`fighters=${BIGGER_BAND}`));
  await skipOpening(page);
  await expect(chips(page, "waiting")).toHaveCount(BIGGER_BAND);
  await expect(page.getByRole("link", { name: String(BIGGER_BAND) })).toHaveAttribute("aria-current", "page");
});

test("another place is chosen from pictures of them, keeping the bands' size", async ({ page }) => {
  await openTrial(page, `&fighters=${BIGGER_BAND}`);
  const places = page.getByRole("button", { name: /^Place/ });
  await expect(places).toContainText("Cottages");
  await places.click();
  const tray = page.getByRole("group", { name: "Places" });
  const cards = tray.getByRole("link");
  await expect(cards).toHaveCount(PLACES);
  await expect(cards.filter({ hasText: "Cottages" })).toHaveAttribute("aria-current", "page");
  await expectPicturesShown(cards.locator("img"));
  await cards.filter({ hasText: "Market square" }).click();
  await expect(page).toHaveURL(/place=market-square/);
  await skipOpening(page);
  await expect(places).toContainText("Market square");
  await expect(chips(page, "waiting")).toHaveCount(BIGGER_BAND);
});

test("dragging the board moves it, the right button turns it and the wheel goes nearer, as in the camp, and none of them lets the chosen fighter go", async ({ page }) => {
  await openTrial(page, "&mood=bright");
  const tag = await tagOfMiddle(page);
  const board = (await page.getByTestId("battlefield").boundingBox(DRAWN))!;
  const middle = { x: board.x + board.width / 2, y: board.y + board.height / 2 };
  const start = await whereItStops(page, tag);
  const drag = (button: "left" | "right") => dragBoard(page, middle, { x: DRAG, y: 0 }, button);
  await drag("left");
  // The whole board goes along with the mouse: the fighter to the right by about as much, and neither up nor down.
  await expect.poll(async () => (await middleOf(tag)).x - start.x, DRAWN).toBeGreaterThan(DRAG / 2);
  const moved = await whereItStops(page, tag);
  expect(Math.abs(moved.y - start.y)).toBeLessThanOrEqual(VIEW_MOVED);
  await drag("right");
  await expect.poll(async () => apart(await middleOf(tag), moved), DRAWN).toBeGreaterThan(VIEW_MOVED);
  const turned = await whereItStops(page, tag);
  // While the CPU draws the board a wheel event can be lost, so the wheel turns again until the view has zoomed.
  await expect.poll(async () => {
    await page.mouse.wheel(0, -DRAG);
    return apart(await middleOf(tag), turned);
  }, DRAWN).toBeGreaterThan(1);
  await expect(tag).toHaveCount(1);
  await expectDragToTakeNothing(page, "the battle");
});

/** The addresses of the pictures that the places to choose from are shown by, each of them there to see. */
async function picturesOfPlaces(page: Page): Promise<string[]> {
  const places = page.getByRole("button", { name: /^Place/ });
  await places.click();
  const pictures = page.getByRole("group", { name: "Places" }).locator("img");
  await expect(pictures).toHaveCount(PLACES);
  await expectPicturesShown(pictures);
  const addresses = await pictures.evaluateAll((all) => all.map((picture) => (picture as HTMLImageElement).src));
  await places.click();
  return addresses;
}

test("the battlefield turns bright and grimdark again while the battle and the camera stay as they are", async ({ page }) => {
  const battle = await openTrial(page);
  const mood = (name: string) => page.getByRole("group", { name: "Mood of the battlefield" }).getByRole("button", { name });
  await expect(mood("Grimdark")).toHaveAttribute("aria-pressed", "true");
  const tag = await tagOfMiddle(page);
  await page.getByTestId("battlefield").focus();
  await holdUntilMoved(page, "KeyE", tag, VIEW_MOVED);
  const moved = await whereItStops(page, tag);
  const grim = await picturesOfPlaces(page);
  for (const [name, inAddress] of [["Bright", "bright"], ["Grimdark", "grimdark"]] as const) {
    await mood(name).click();
    await framesDrawn(page);
    await expect(battle).toHaveAttribute("data-state", "ready", DRAWN);
    await expect(mood(name)).toHaveAttribute("aria-pressed", "true");
    await expect(page).toHaveURL(new RegExp(`mood=${inAddress}`));
    await expect(chips(page, "waiting")).toHaveCount(OPENING_BAND);
    expect(apart(await middleOf(tag), moved), name).toBeLessThanOrEqual(1);
    // The other places are shown as they would look.
    const pictures = await picturesOfPlaces(page);
    expect(pictures.filter((picture) => grim.includes(picture)), name).toEqual(name === "Grimdark" ? grim : []);
  }
});

/** Whether a pixel is so many times as red as it is green and blue. */
const isRedder = (red: number, green: number, blue: number, times: number) => red > CLEARLY && red > green * times && red > blue * times;

/** How many pixels of the board are clearly green, as hexes free to walk on are lit, how many clearly red, as closed ones are, and how many of the thinner red of ground that a guard watches, once the page has drawn what was just done. */
async function groundLit(page: Page, clip = SMALL_BOARD): Promise<{ readonly green: number; readonly red: number; readonly watched: number }> {
  await framesDrawn(page);
  const picture = await page.screenshot({ clip, timeout: LAYOUT_ONLY.timeout });
  return {
    green: await countPixels(page, picture, (red, green, blue) => green > red + CLEARLY && green > blue + CLEARLY),
    red: await countPixels(page, picture, (red, green, blue) => isRedder(red, green, blue, LIT_RED)),
    watched: await countPixels(page, picture, (red, green, blue) => isRedder(red, green, blue, WATCHED_RED) && green < blue * NOT_ORANGE),
  };
}

/** Checks that whoever stands under a tag lights up with the mouse on them, and no longer once it is on a button; tells where on them it was. */
async function expectToLightUp(page: Page, tag: Spot): Promise<Spot> {
  const light = page.getByTestId("lit-fighter");
  const button = page.locator(".battle-bar button").last();
  const on = { ...tag };
  // Down from the tag, which is over their head, as far as it takes.
  await expect.poll(async () => {
    on.y = on.y + DOWN_THEM > tag.y + FIGURE_REACH ? tag.y + DOWN_THEM : on.y + DOWN_THEM;
    await page.mouse.move(on.x, on.y);
    await framesDrawn(page);
    return light.getAttribute("class");
  }, DRAWN).toContain("pointed");
  const clip = (await light.boundingBox())!;
  // Without the name tags of whoever stands before them, which may lie over the light.
  const brightness = async () => brightnessOf(page, await page.screenshot({ clip, style: WITHOUT_TAGS, timeout: LAYOUT_ONLY.timeout }));
  const lit = await brightness();
  await button.hover();
  await expect(light).not.toHaveClass(/pointed/, DRAWN);
  expect(lit).toBeGreaterThan((await brightness()) * LIT_FIGHTER);
  return on;
}

test.describe("in a small window, which is drawn faster", () => {
  test.use({ viewport: SMALL_WINDOW });

  test("on hexes, holding left Alt shows where one can walk and what is closed, for as long as it is held", async ({ page }) => {
    await openTrial(page, "&move=hexes");
    // The last click was on a button: the key works all the same.
    await page.getByRole("button", { name: "Pause" }).click();
    await expect(page.getByRole("button", { name: "Go on" })).toBeVisible();
    const before = await groundLit(page);
    await page.keyboard.down("AltLeft");
    const held = await groundLit(page);
    await page.keyboard.up("AltLeft");
    const after = await groundLit(page);
    expect(held.green - before.green).toBeGreaterThan(LIT_GROUND);
    expect(held.red - before.red).toBeGreaterThan(LIT_CLOSED);
    expect(after.green - before.green).toBeLessThan(LIT_GROUND / 10);
    expect(after.red - before.red).toBeLessThan(LIT_CLOSED / 2);
  });

  test("the ground the mouse points at is marked, a fighter it is on lit up, and neither once the mouse is elsewhere", async ({ page }) => {
    await openTrial(page);
    await page.getByRole("button", { name: "Pause" }).click();
    const spot = { x: SMALL_BOARD.x + SMALL_BOARD.width * 0.6, y: SMALL_BOARD.y + SMALL_BOARD.height * 0.25 };
    const clip = { x: spot.x - ROUND_THE_MOUSE, y: spot.y - ROUND_THE_MOUSE, width: ROUND_THE_MOUSE * 2, height: ROUND_THE_MOUSE * 2 };
    const borderShown = async () => {
      await framesDrawn(page);
      const picture = await page.screenshot({ clip, timeout: LAYOUT_ONLY.timeout });
      return countPixels(page, picture, (red, green, blue) => green > BORDER_GREEN && green >= red && blue > green);
    };
    const before = await borderShown();
    await page.mouse.move(spot.x, spot.y);
    await expect.poll(borderShown, DRAWN).toBeGreaterThan(before + BORDER_SHOWN);
    await page.getByRole("button", { name: "Go on" }).hover();
    await expect.poll(borderShown, DRAWN).toBeLessThanOrEqual(before);

    await page.locator(".band .tactics-chip").first().dblclick();
    await expectToLightUp(page, await whereItStops(page, page.getByTestId("fighter-tag")));
  });

  test("the band and time stop as an enemy comes in sight, whom the view shows, the ground they watch while left Alt is held or the mouse is on them, and who is lit up under it and attacked by a click", async ({ page }) => {
    const battle = await openTrial(page, "", GUARD.seed);
    await page.mouse.click(GUARD.ahead.x, GUARD.ahead.y);
    const news = page.getByTestId("news-line");
    await expect(news).toContainText("in sight", ENEMY_TURN);
    await expect(page.getByTestId("turn")).toHaveText("Paused", ENEMY_TURN);
    await expect(chips(page, "waiting")).toHaveCount(OPENING_BAND);
    await expect(battle).toHaveAttribute("data-phase", "walking");
    await expect(page.getByTestId("hint")).toContainText("Click an enemy to attack");
    // The mouse off the board, as the view has gone to the enemy meanwhile, who may stand under it or watch the ground there.
    await page.getByTestId("turn").hover();
    await whereItStops(page, page.locator(ENEMY_TAG).first());
    const watched = async () => (await groundLit(page, BETWEEN_PANELS)).watched;
    const unwatched = await watched();
    await page.keyboard.down("AltLeft");
    await expect.poll(watched, DRAWN).toBeGreaterThan(unwatched + LIT_WATCHED);
    await page.keyboard.up("AltLeft");
    await expect.poll(watched, DRAWN).toBeLessThan(unwatched + LIT_WATCHED / 2);
    // How many of them come in sight at once is up to how fast the machine draws, as they walk about.
    const [name] = ((await news.textContent()) ?? "").split(/ and \d+ more| in sight/);
    const tag = page.locator(ENEMY_TAG).filter({ hasText: name }).first();
    await expect(tag).toBeVisible();
    // Their portrait, at the right, tells of them, and shows on the board which of them it is.
    const portrait = page.locator(".enemies .tactics-chip").filter({ hasText: name }).first();
    await expect(portrait.locator(".portrait > img")).toBeVisible();
    await portrait.hover();
    await expect(page.getByTestId("enemies")).toHaveText(new RegExp(`^${name}`, "u"));
    await expect(page.getByTestId("lit-fighter")).toHaveClass(/pointed/u, DRAWN);
    await expect.poll(watched, DRAWN).toBeGreaterThan(unwatched + LIT_WATCHED);
    const enemy = await expectToLightUp(page, await whereItStops(page, tag));

    // Over them the mouse is no arrow but what they would be attacked with.
    const arrow = await boardCursor(page);
    await page.mouse.move(enemy.x, enemy.y);
    await expectToAim(page, "strike");
    expect(await boardCursor(page)).not.toBe(arrow);
    await page.mouse.click(enemy.x, enemy.y);
    await expect(page.getByTestId("turn")).not.toHaveText("Paused", DRAWN);
    await expect(battle).toHaveAttribute("data-phase", "fighting", ENEMY_TURN);
  });

  test.describe("a house right before the band", () => {
    const tagIn = (page: Page) => page.getByTestId("fighter-tag");
    const pictureOf = async (page: Page, clip: Box) => {
      await framesDrawn(page);
      return page.screenshot({ clip, style: WITHOUT_TAGS, timeout: LAYOUT_ONLY.timeout });
    };
    const brightness = async (page: Page, clip: Box) => brightnessOf(page, await pictureOf(page, clip));

    /** Picks the first of the band and brings the house into the window. */
    const lookAtIt = async (page: Page, seed = HOUSE.seed) => {
      await openTrial(page, "&place=open-country&mood=bright", seed);
      await page.locator(".tactics-chip").first().dblclick();
      const { x, y } = await whereItStops(page, tagIn(page));
      await dragBoard(page, HOUSE.grip, { x: HOUSE.towards.x - x, y: HOUSE.towards.y - y });
      await whereItStops(page, tagIn(page));
    };

    /** Sends her there and waits until she has got there, somewhere in the house. */
    const sendTo = async (page: Page, spot: Spot) => {
      await page.mouse.click(spot.x, spot.y);
      await expect(chips(page, "underWay")).toHaveCount(1, DRAWN);
      await expect(chips(page, "waiting")).toHaveCount(OPENING_BAND, ENEMY_TURN);
      const within = await whereItStops(page, tagIn(page));
      expect(within.x).toBeGreaterThan(HOUSE.all.x);
      expect(within.x).toBeLessThan(HOUSE.all.x + HOUSE.all.width);
      expect(within.y).toBeGreaterThan(HOUSE.all.y);
      expect(within.y).toBeLessThan(HOUSE.all.y + HOUSE.all.height);
    };

    test("is gone into by a click on it, and is open while somebody is inside or left Alt is held", async ({ page }) => {
      await lookAtIt(page);
      const front = () => brightness(page, HOUSE.front);
      const closed = await front();
      await page.keyboard.down("AltLeft");
      await expect.poll(front, DRAWN).toBeLessThan(closed * FLOOR_DARKER);
      await page.keyboard.up("AltLeft");
      await expect.poll(front, DRAWN).toBeGreaterThan(closed * FLOOR_DARKER);

      await sendTo(page, HOUSE.inside);
      await expect.poll(front, DRAWN).toBeLessThan(closed * FLOOR_DARKER);
    });

    test("shows any of its floors, by Ctrl and the wheel, by button and by key, and is walked up and down in", async ({ page }) => {
      await lookAtIt(page);
      const shown = page.getByTestId("storeys").locator('[aria-pressed="true"]');
      const arrow = tagIn(page).getByRole("img", { name: /^On a floor/ });
      // The page is told of the wheel, as an event of its own may be lost while the CPU draws the board.
      const turnWheel = (deltaY: number) => page.getByTestId("battlefield").dispatchEvent("wheel", { deltaY, ctrlKey: true, cancelable: true });
      await expect(shown).toHaveText("Roofs");
      for (const [deltaY, floor] of [[-WHEEL_PUSH, "Upper floor"], [-WHEEL_PUSH, "Ground"], [WHEEL_PUSH, "Upper floor"], [WHEEL_PUSH, "Roofs"]] as const) {
        await turnWheel(deltaY);
        await expect(shown).toHaveText(floor);
      }
      await page.getByRole("button", { name: "Upper floor" }).click();
      await expect(shown).toHaveText("Upper floor");
      await sendTo(page, HOUSE.upstairs);
      await expect(shown).toHaveText("Upper floor");
      await expect(arrow).toHaveCount(0);

      const ground = await brightness(page, HOUSE.beside);
      await page.keyboard.press("PageDown");
      await expect(shown).toHaveText("Ground");
      await page.keyboard.press("PageDown");
      await expect(shown).toHaveText("Cellar");
      await expect(arrow).toHaveAccessibleName("On a floor above:", DRAWN);
      await expect.poll(() => brightness(page, HOUSE.beside), DRAWN).toBeLessThan(ground * UNDER_THE_GROUND);
      await chips(page, "waiting").nth(1).click();
      await expect(shown).toHaveText("Roofs");
      await chips(page, "waiting").first().click();
      await expect(shown).toHaveText("Upper floor");
    });

    test("shows what lies in it once somebody of the band sees it, with a cursor of its own over it, and a click on its price has it taken along", async ({ page }) => {
      await lookAtIt(page, HOUSE.withFinds);
      const signs = page.getByTestId("find-sign");
      const carried = page.getByTestId("carried");
      await sendTo(page, HOUSE.inside);
      await expect(signs.first()).toBeVisible();
      await expect(carried).toHaveCount(0);
      // What it is, is said only while it is pointed at.
      const priceAlone = /^\d+ gold$/;
      await expect(signs.first()).toHaveText(priceAlone);
      // The dearest is a large one, which takes both hands.
      const prices = await signs.evaluateAll((all) => all.map((sign) => Number.parseInt(sign.textContent ?? "", 10)));
      const dearest = signs.nth(prices.indexOf(Math.max(...prices)));
      const { x, y, width, height } = await atRest(dearest);
      // It stands under where the stalk of its sign ends, and the mouse is a hand over the thing itself as over its sign.
      const cursor = () => boardCursor(page);
      const stalk = await dearest.evaluate((sign) => Number.parseFloat((sign as HTMLElement).style.getPropertyValue("--stalk")));
      await page.mouse.move(HOUSE.beside.x, HOUSE.beside.y);
      await expect.poll(() => page.locator(".battle-view.on-thing").count()).toBe(0);
      const overGround = await cursor();
      await page.mouse.move(x + width / 2, y + height + stalk + BELOW_STALK);
      await expect.poll(cursor).not.toBe(overGround);
      const overThing = await cursor();
      await page.mouse.move(HOUSE.beside.x, HOUSE.beside.y);
      await expect.poll(cursor).toBe(overGround);
      await page.mouse.move(x + width / 2, y + height / 2);
      await expect(signs.filter({ hasNotText: priceAlone })).toHaveCount(1);
      await expect.poll(cursor).toBe(overThing);
      await page.mouse.click(x + width / 2, y + height / 2);
      await expect(carried).toHaveText(/\d/, ENEMY_TURN);
      // The button to put it down stands clear of the words beside it.
      await expect(page.getByRole("button", { name: /^Put down/ })).toBeVisible();
      await expect.poll(() => clashes(page)).toEqual([]);
      await expect(signs).toHaveCount(prices.length - 1);
    });
  });
});

test("a battlefield left bright opens bright the next time", async ({ page }) => {
  await openTrial(page, "&mood=grimdark");
  await page.getByRole("button", { name: "Bright" }).click();
  await openTrial(page);
  await expect(page.getByRole("button", { name: "Bright" })).toHaveAttribute("aria-pressed", "true");
});

test.describe("on a phone", () => {
  test.use({ viewport: PHONE, hasTouch: true });

  test("everything fits either way up, and a finger sends the band off and fights", async ({ page }) => {
    await openTrial(page);
    await expect(page.getByTestId("frame-rate")).toContainText("FPS", DRAWN);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(PHONE.width);
    await expect.poll(() => clashes(page)).toEqual([]);
    expect(Math.max(...await weaponsInCorners(page))).toBe(2);
    await expect(page).toHaveScreenshot("trial-phone.png", LAYOUT_ONLY);

    // The tray of places opens within the screen, and closes at a touch outside it.
    await page.getByRole("button", { name: /^Place/ }).tap();
    await expectOnScreen(page, page.getByRole("group", { name: "Places" }));
    await page.getByRole("button", { name: /^Place/ }).tap();

    await page.getByTestId("battlefield").tap({ position: { x: PHONE.width / 2, y: PHONE.height * 0.35 } });
    await expect(chips(page, "underWay").first()).toBeVisible();
    await meetTheEnemy(page);
    await expect(page.getByTestId("turn")).toHaveText("Your turn", ENEMY_TURN);
    await chips(page, "ready").first().tap();
    await expect(chips(page, "acting")).toHaveCount(1);
    await expect.poll(() => clashes(page)).toEqual([]);
    // Names over heads and long advice would hide the fight: over whoever acts stand their points alone, and of what to do only the first thing is told.
    const acting = page.getByTestId("fighter-tag").filter({ has: page.getByTestId("points-left") });
    await expect(acting).toBeVisible();
    await expect(acting.locator(".tag-name")).toHaveCount(1);
    await expect(acting.locator(".tag-name")).toBeHidden();
    await expect(page.locator(".hint-more")).toHaveCount(1);
    await expect(page.locator(".hint-more")).toBeHidden();

    // Whoever of the enemies is pointed at stays where they are, though what is said over them takes more or less room then.
    const enemy = page.locator(".enemies .tactics-chip").first();
    const before = await enemy.boundingBox();
    await enemy.hover();
    await expect(page.getByTestId("enemies")).not.toContainText("in sight");
    expect(await enemy.boundingBox()).toEqual(before);

    await page.setViewportSize(PHONE_ON_ITS_SIDE);
    await expect.poll(() => clashes(page)).toEqual([]);
    await expect(page).toHaveScreenshot("trial-phone-on-its-side.png", FIGHT_LAYOUT_ONLY);
    await page.getByRole("button", { name: /^Place/ }).tap();
    await expectOnScreen(page, page.getByRole("group", { name: "Places" }));
    await expectReadable(page.getByRole("group", { name: "Places" }).locator(".look-card-name"));
    await page.getByRole("button", { name: /^Place/ }).tap();
  });
});
