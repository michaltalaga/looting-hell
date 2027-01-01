import { expectOverLayout } from "./adminTools.ts";
import { atRest } from "./atRest.ts";
import { KIT_CARD_LAYOUT, KIT_LAYOUT, band, card, chooseMission, funds, learnAll, readMission, scene, villagers } from "./campPage.ts";
import type { Locator, Page } from "@playwright/test";
import { LEADER_FALLS } from "./dice.ts";
import { drawingsWhile } from "./drawings.ts";
import { switchDrollery } from "./drolleries.ts";
import { expectToFit } from "./fit.ts";
import { expect, test } from "./fixtures.ts";
import { WHOLE } from "./inSight.ts";
import { isSave, OWN_COMPUTER, startGame } from "./newGame.ts";
import { goAt, hurry } from "./pace.ts";
import { DRAWN, TEST_IN_3D_MS } from "./patience.ts";
import { brightnessOf, expectPicturesShown, inSquaresOf, shownAs } from "./pictures.ts";
import { campIsAt, hasPapers, hasRelics } from "./savedGame.ts";
import { signInAs } from "./signInPage.ts";
import { noteWords } from "./wordsSeen.ts";

// The 3D camp draws its models on the CPU, so it runs with the other heavy 3D specs, one at a time.

/** Small enough to be drawn quickly on a CPU, wide enough for a card beside the camp. */
const WINDOW = { width: 960, height: 640 };
/** Drawn several times faster still, for a test that opens one 3D view after another. */
const SMALL_WINDOW = { width: 480, height: 320 };
/** How long a walk, or a building going up, may take: some twenty seconds, or forty on a machine that draws one frame a second, as the camp makes up for half a second of each late frame where a program watches (`keepsTime`). */
const WALKED = { timeout: 90_000 };
/** How long it takes at most until somebody who died has been fetched, a grave dug for them and the priest called to it. */
const BURIED = { timeout: 240_000 };
const BUILT = WALKED;
/** How far one drag moves the mouse over the camp, and one push of the wheel, in pixels. */
const DRAG = 250;
const PUSH = 400;
/** How far the mouse goes with its right button down, to look round to the side, in pixels. */
const TURN = 80;
/** The most pieces Chrome may draw what lies before the board in, and leave it at that: a sheet is one in this window, and all the rest three, twice, as the way back fades in at the end. Drawn at every size on the way they would be hundreds. */
const DRAWN_ONCE = 8;
/** What lights up under the mouse is at least so many times as bright as before, all in all. */
const LIT_UP = 1.2;
/** The size of pixel art looked at: so many page pixels to an art pixel. */
const PIXEL = 2;
/** A spot on the road with nobody on it. */
const BARE = { x: 480, y: 420 };
/** The picture's corner, where nothing stands wherever the player looks from. */
const CORNER = { x: 0, y: 0 };
/** How far a building's plate must have moved on the screen for the player to have walked on, in pixels. */
const WALKED_ON = 60;
/** A building that the player has walked up to is at least so many times as large in the picture as from where they came in. */
const COME_NEAR = 1.5;
/** How far down the screen somebody carried out of the distant gate must have come to be on their way for sure, in pixels. */
const CARRIED_ON = 4;
/** So far within a sheet's left edge the mouse is on it for sure, in pixels. */
const SHEET_EDGE = 20;
/** Under the planks that the missions are nailed to, for whoever stands before them. */
const BESIDE_THE_BOARD = { x: 5, y: WINDOW.height - 10 };
/** A sheet on the way to be read is at least so many times smaller than there when it takes over from the one nailed up. In pixel art, drawn on the CPU, frames come half a second apart, a quarter of the way: the first in which it is whole may show it at three quarters of its size. */
const STILL_SMALLER = 1.25;
/** How much lower on the screen than by the distant gate anybody is who is in their place in camp, in pixels. */
const BACK_IN_CAMP = 60;
/** This share of their way back to their seat a fighter has gone once they can't but be walking, and the most of it that one frame may show them go, however late it came. */
const WELL_ON_THE_WAY = 0.4;
const A_STEP = 0.25;
/** Whoever is seen so much further from the bonesetter's tent than before, or nearer, has gone elsewhere: a share of its width. */
const WENT_OFF = 0.3;
/** The part of the window looked at for its pixels, clear of the page's header, and what is laid over the camp, left out there. */
const PATCH = { x: 120, y: 200, width: 600, height: 300 };
const BARE_CAMP = { clip: PATCH, style: ".view-overlay, .camp-hud, [data-testid='board-screen'] { visibility: hidden }", ...DRAWN };

/** What the notice at the gate of Hell says above all. */
const NOTICE = "No looting without a permit";
/** A relic, and its model, which the camp loads only to show it. */
const RELIC = { id: "arm-of-st-christopher", model: "/arm-on-cushion-" };
/** A saved game whose band has that relic, as winning it takes missions. */
const withRelic = (saved: string): unknown => JSON.parse(saved, (key, value: unknown) => (key === "stash" ? [{ lootId: RELIC.id, amount: 1 }] : value));
/** The one that breaks the first seal on the map of hell. */
const OPENS_THE_STORM = "toe-of-st-servatius";

test.describe.configure({ timeout: TEST_IN_3D_MS });
test.use({ viewport: WINDOW });

const plate = (page: Page, id: string) => scene(page).locator(`[data-plot="${id}"]`);
/** What covers a thing itself in the picture, such as `fighter <id>`. */
const covering = (page: Page, thing: string) => scene(page).locator(`[data-covers="${thing}"]`);
const house = (page: Page, id: string) => covering(page, `building ${id}`);
/** Somebody of the camp who isn't in the band. */
const villager = (page: Page, id: string) => villagers(page).and(page.locator(`[data-villager="${id}"]`));

/** Has villagers stay where they are, for whoever is to point at one: they would walk off to the next thing they see to meanwhile. */
const nobodyWalksOff = (page: Page) => page.emulateMedia({ reducedMotion: "reduce" });

async function openCamp(page: Page, warband?: string, seed?: number): Promise<void> {
  await startGame(page, warband, seed);
  await expect(scene(page)).toHaveAttribute("data-scene", "camp", DRAWN);
  await expect(scene(page)).toHaveAttribute("data-state", "ready", DRAWN);
}

/** The first mission's sheet to be read, as one frame of the walk to the board showed it. */
interface SheetSeen {
  readonly reading: string;
  readonly wide: number;
  readonly opacity: number;
}

/** Writes down how that sheet is shown in every frame from now until the player is before the board. */
async function watchSheet(page: Page): Promise<() => Promise<readonly SheetSeen[]>> {
  const watching = await page.evaluateHandle(() => {
    const frames: SheetSeen[] = [];
    const look = () => {
      const board = document.querySelector<HTMLElement>(".quest-board");
      const sheet = board?.querySelector("[data-mission]");
      const reading = board?.dataset["reading"] ?? "";
      if (sheet) frames.push({ reading, wide: sheet.getBoundingClientRect().width, opacity: Number(getComputedStyle(sheet).opacity) });
      if (reading !== "there") requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
    return frames;
  });
  return () => watching.jsonValue();
}

/** How far down the screen a building's plate stands, in pixels: it moves as the player walks. */
async function plateDown(page: Page, id: string): Promise<number> {
  const box = await plate(page, id).boundingBox();
  return box ? box.y : Number.NaN;
}

/** The part of the window that a thing in the camp takes. */
async function placeOf(page: Page, thing: string) {
  const clip = await covering(page, thing).boundingBox();
  if (!clip) throw new Error(`No ${thing} in sight`);
  return clip;
}

/** How bright each of these things in the camp is in the picture now, all in all. */
async function brightnessAt(page: Page, things: readonly string[]): Promise<readonly number[]> {
  const picture = await page.screenshot(DRAWN);
  return Promise.all(things.map(async (thing) => brightnessOf(page, picture, await placeOf(page, thing))));
}

/** Puts the mouse on a thing in the camp, and expects it alone to light up, brighter in the picture than it was. Gives the colour of its name meanwhile. `away`: where the mouse is on nothing before. */
async function expectToLightUp(page: Page, thing: string, away: { readonly x: number; readonly y: number } = CORNER): Promise<string> {
  await atRest(covering(page, thing));
  await page.mouse.move(away.x, away.y);
  const lit = scene(page).locator(".covering.pointed");
  await expect(lit).toHaveCount(0);
  const clip = await placeOf(page, thing);
  const [before = Number.NaN] = await brightnessAt(page, [thing]);
  await page.mouse.move(clip.x + clip.width / 2, clip.y + clip.height / 2);
  await expect(lit).toHaveCount(1);
  await expect(lit).toHaveAttribute("data-covers", thing);
  const [lightened = Number.NaN] = await brightnessAt(page, [thing]);
  expect(lightened, thing).toBeGreaterThan(before * LIT_UP);
  return scene(page).locator("button.pointed .plate").evaluate((plate) => getComputedStyle(plate).color);
}

test("the camp opens on its road, where every building and every fighter can be clicked, and stays so after a reload", async ({ page }) => {
  await openCamp(page);
  await expect(scene(page).locator("[data-plot]")).toHaveCount(6);
  const fighters = band(page);
  await expect(fighters).toHaveCount(6);
  await page.mouse.move(0, 0);
  await expect(page).toHaveScreenshot("camp-3d.png", { ...KIT_LAYOUT, ...DRAWN });

  // Nobody stands so that another can't be clicked. The villagers of the cemetery are out of the picture here.
  const hidden = await fighters.or(villagers(page)).evaluateAll((all) =>
    all.filter((person) => {
      const { x, y, width, height } = person.getBoundingClientRect();
      const [across, down] = [x + width / 2, y + height / 2];
      return across > 0 && document.elementFromPoint(across, down)?.closest("button") !== person;
    }).map((person) => person.getAttribute("aria-label"))
  );
  expect(hidden).toEqual([]);

  // A building is clicked anywhere on it: its name lights up once the mouse is on its walls, well below that name.
  const covered = await scene(page).locator('[data-covers^="building "]').evaluateAll((all) =>
    all.filter((building) => {
      const { x, y, width, height } = building.getBoundingClientRect();
      return document.elementFromPoint(x + width / 2, y + height / 2) !== building;
    }).map((building) => building.getAttribute("data-covers"))
  );
  expect(covered).toEqual([]);
  const tent = await atRest(house(page, "bonesetters-tent"));
  await page.mouse.move(tent.x + tent.width / 2, tent.y + tent.height * 0.7);
  await expect(plate(page, "bonesetters-tent")).toHaveClass(/pointed/);
  await page.mouse.down();
  await page.mouse.up();
  await expect(card(page, "bonesetters-tent")).toBeVisible();
  // The player walks up to it, and back once they have done with it.
  const tall = async () => (await house(page, "bonesetters-tent").boundingBox())?.height ?? Number.NaN;
  await expect.poll(tall, WALKED).toBeGreaterThan(tent.height * COME_NEAR);
  await page.keyboard.press("Escape");
  await expect(card(page, "bonesetters-tent")).toHaveCount(0);
  await expect.poll(async () => Math.abs((await tall()) - tent.height), WALKED).toBeLessThan(1);

  await fighters.last().click();
  await expect(fighters.last()).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("[data-fighter-card]")).toHaveAttribute("data-fighter-card", (await fighters.last().getAttribute("data-fighter")) ?? "");
  // A click on the bare road lets go of whoever was picked.
  await page.mouse.click(BARE.x, BARE.y);
  await expect(page.locator("[data-fighter-card]")).toHaveCount(0);
  await expect(fighters.last()).toHaveAttribute("aria-pressed", "false");
  await expect(villager(page, "alewife")).toHaveCount(0);
  await house(page, "gaping-jaw").click();
  await page.getByRole("button", { name: "Build · 160 gold" }).click();
  await expect(funds(page)).toHaveText("340");
  // The tavern goes up before the player's eyes, and then stands there.
  await expect(scene(page)).toHaveAttribute("data-state", "building", DRAWN);
  await expect(scene(page)).toHaveAttribute("data-state", "ready", BUILT);
  await expect(plate(page, "gaping-jaw")).toHaveClass(/status-built/);
  // Whoever keeps it comes with it.
  await expect(villager(page, "alewife")).toHaveCount(1);

  await page.reload();
  await expect(scene(page)).toHaveAttribute("data-scene", "camp", DRAWN);
});

test("whatever the mouse is on in the camp lights up, a fighter, the board of missions or, in a colour of their own, a villager, and all of it at once while left Alt is held", async ({ page }) => {
  await nobodyWalksOff(page);
  await openCamp(page);
  const leader = await band(page).first().getAttribute("data-fighter");
  const things = [`fighter ${leader}`, "missions", "villager porter"];
  const own = await expectToLightUp(page, `fighter ${leader}`);
  expect(await expectToLightUp(page, "missions")).toBe(own);
  expect(await expectToLightUp(page, "villager porter")).not.toBe(own);
  await page.mouse.move(CORNER.x, CORNER.y);
  const lit = scene(page).locator(".all-lit");
  const all = [...things, "building bonesetters-tent"];
  const before = await brightnessAt(page, all);
  const lightened = async () => (await brightnessAt(page, all)).map((now, index) => now / (before[index] ?? Number.NaN));
  await page.keyboard.down("AltLeft");
  await expect(lit).toHaveCount(1);
  expect(Math.min(...await lightened())).toBeGreaterThan(LIT_UP);
  await page.keyboard.up("AltLeft");
  await expect(lit).toHaveCount(0);
  expect(Math.max(...await lightened())).toBeLessThan(LIT_UP);
});

test("the gate of Hell lights up under the mouse, by its face alone, and a click on it spreads out the map of hell over the camp, with the relic that opens the next level", async ({ page }) => {
  await startGame(page);
  await hasRelics(page, [OPENS_THE_STORM]);
  await expect(scene(page)).toHaveAttribute("data-state", "ready", DRAWN);
  await expectToLightUp(page, "hell");
  const face = await atRest(covering(page, "hell"));
  await page.mouse.click(face.x + face.width / 2, face.y + face.height / 2);
  const map = page.getByTestId("map-screen");
  await expect(map).toBeVisible();
  // The camp is still there behind it, without its own buttons.
  await expect(scene(page).locator("canvas")).toBeVisible();
  await expect(scene(page).locator("[data-plot]").first()).toBeHidden();
  await map.locator(".hell-map-below").hover();
  await expectPicturesShown(map.locator(".hell-map-told .hell-map-relic img"));
  await page.keyboard.press("Escape");
  await expect(map).toHaveCount(0);
  await expect(plate(page, "gaping-jaw")).toBeVisible();
});

test("a notice hangs at the gate of Hell while it asks for a permit; a click on it shows it from near, with what of the permit the band has", async ({ page }) => {
  await startGame(page);
  const notice = scene(page).getByRole("button", { name: NOTICE });
  await expect(scene(page)).toHaveAttribute("data-state", "ready", DRAWN);
  await expect(notice).toHaveCount(0);
  await hasPapers(page, 1);
  await expect(scene(page)).toHaveAttribute("data-state", "ready", DRAWN);
  await notice.click();
  const sheet = page.locator("[data-notice-sheet]");
  await expect(sheet).toBeInViewport({ ...WHOLE, ...WALKED });
  await expect(sheet.locator(".notice-paper.had")).toHaveText([/form/i]);
  await expect(sheet.locator(".notice-paper.missing")).toHaveCount(2);
  await expectToFit(page, "the notice at the gate");
  await page.keyboard.press("Escape");
  await expect(sheet).toHaveCount(0);
});

test("a click on a villager has them say something over their head, and something else at the next", async ({ page }) => {
  await nobodyWalksOff(page);
  await openCamp(page);
  const porter = villager(page, "porter");
  const said = await noteWords(page);
  await porter.click();
  await expect(porter.locator(".plate-trade")).toHaveText("Porter");
  await expect.poll(async () => (await said()).length, DRAWN).toBe(1);
  // Nothing else is opened by it, and once they have said it they are let go by themselves.
  await expect(page.locator(".camp-card")).toHaveCount(0);
  await expect(page.getByTestId("spoken")).toHaveCount(0, DRAWN);
  await expect(porter).toHaveAttribute("aria-pressed", "false");
  await porter.click();
  await expect.poll(async () => (await said()).length, DRAWN).toBe(2);
  const [first, second] = await said();
  expect(second?.words).not.toBe(first?.words);
  for (const { by, isWhole, isOverThem } of [first!, second!]) expect({ by, isWhole, isOverThem }).toEqual({ by: "porter", isWhole: true, isOverThem: true });
});

test("a band stands right before the gate of Hell until somebody turns up; then its young camp is down the road and has only what somebody is there for, nobody gets to see that there is more of the road, and whoever waits says what for", async ({ page }) => {
  await nobodyWalksOff(page);
  await openCamp(page);
  const isReady = () => expect(scene(page)).toHaveAttribute("data-state", "ready", DRAWN);
  await campIsAt(page, 0, []);
  await isReady();
  await expect(scene(page).locator("[data-plot]")).toHaveCount(0);
  await expect(scene(page).getByRole("button", { name: "The gate of Hell" })).toBeVisible();
  for (const name of ["Missions", "Go to the cemetery"]) await expect(scene(page).getByRole("button", { name })).toBeHidden();
  await page.mouse.move(0, 0);
  await expect(page).toHaveScreenshot("band-before-the-gate.png", { ...KIT_LAYOUT, ...DRAWN });

  await campIsAt(page, 0, ["bonesetters-tent", "fences-stall", "cauldron-forge"], { built: { "fences-stall": 1 } });
  await isReady();
  await expect(scene(page).locator("[data-plot]")).toHaveCount(3);
  await expect(scene(page).getByRole("button", { name: "Go to the cemetery" })).toBeHidden();
  await page.mouse.move(0, 0);
  await expect(page).toHaveScreenshot("camp-at-the-gate.png", { ...KIT_LAYOUT, ...DRAWN });

  // Dragged up by far, the camp comes no further than where the player came in.
  const before = await plateDown(page, "bonesetters-tent");
  await page.mouse.move(BARE.x, BARE.y + DRAG / 2);
  await page.mouse.down();
  await page.mouse.move(BARE.x, BARE.y - DRAG, { steps: 10 });
  await page.mouse.up();
  await atRest(plate(page, "bonesetters-tent"));
  expect(Math.abs((await plateDown(page, "bonesetters-tent")) - before)).toBeLessThan(WALKED_ON);

  const said = await noteWords(page);
  await villager(page, "smith").click();
  await expect.poll(async () => (await said()).map(({ by, words, isWhole }) => ({ by, isWhole, asks: words.includes("cauldron") })), DRAWN).toEqual([{ by: "smith", isWhole: true, asks: true }]);

  await campIsAt(page, 1, ["bonesetters-tent", "fences-stall", "cauldron-forge", "gaping-jaw"], { built: { "cauldron-forge": 1 } });
  await isReady();
  await expect(scene(page).locator("[data-plot]")).toHaveCount(4);
  await expect(scene(page).getByRole("button", { name: "Go to the cemetery" })).toBeHidden();
  await page.mouse.move(0, 0);
  await expect(page).toHaveScreenshot("camp-on-its-way.png", { ...KIT_LAYOUT, ...DRAWN });
});

/** Writes down in every frame from now on how far the last of these people is seen from the bonesetter's tent: so many times its width, wherever they are looked at from. */
async function watchFromTent(page: Page, who = "[data-fighter]"): Promise<() => Promise<readonly number[]>> {
  const watching = await page.evaluateHandle((people) => {
    const frames: number[] = [];
    const middle = (selector: string) => {
      const { x, y, width, height } = [...document.querySelectorAll(`[data-testid="camp-scene"] ${selector}`)].at(-1)?.getBoundingClientRect() ?? new DOMRect(NaN);
      return { x: x + width / 2, y: y + height / 2, width };
    };
    const look = () => {
      const [tent, person] = [middle('[data-covers="building bonesetters-tent"]'), middle(people)];
      frames.push(Math.hypot(person.x - tent.x, person.y - tent.y) / tent.width);
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
    return frames;
  }, who);
  return () => watching.jsonValue();
}

test("for an admin of the site a villager goes and does at a click what else they do in the camp, and the player goes along", async ({ page }) => {
  await nobodyWalksOff(page);
  await signInAs(page);
  await openCamp(page);
  const porter = villager(page, "porter");
  const tools = await expectOverLayout(page.locator("body"));
  await porter.click();
  await expect(porter).toHaveAttribute("aria-pressed", "true");
  expect(await expectOverLayout(page.locator("body")), "and what the porter can be asked for").toBe(tools + 1);
  await page.getByRole("button", { name: "Animations" }).click();
  const prompts = page.getByTestId("animations");
  await expectToFit(page, "the camp with a villager's animations open");
  await expect(prompts).toHaveScreenshot("animations.png", { ...KIT_LAYOUT, ...DRAWN });
  const seen = await watchFromTent(page, '[data-covers="villager porter"]');
  const now = async () => (await seen()).at(-1) ?? Number.NaN;
  await expect.poll(now).toBeGreaterThan(0);
  const before = await now();
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await prompts.getByRole("button", { name: "Knock on a keg" }).click();
  await expect(prompts.getByRole("status")).toHaveText("They do it now.");
  // Spoken to, they would stay where they are but for that.
  await expect.poll(async () => Math.abs((await now()) - before), WALKED).toBeGreaterThan(WENT_OFF);
  await expect(porter).toBeInViewport({ ...WHOLE, ...WALKED });
});

test.describe("on the computer that serves the game", () => {
  test.use(OWN_COMPUTER);

  test("somebody lives in the hanging cage only while an admin has it so: whoever points at it is offered to open it, and is told off for trying", async ({ page }) => {
    await openCamp(page);
    const tenant = villager(page, "tenant");
    await expect(tenant).toHaveCount(0);
    await switchDrollery(page, "The tenant");
    await expect(tenant).toHaveCount(1);
    // They never walk in, as a cage has no way up, so they are at rest from the first.
    await atRest(tenant);
    const said = await noteWords(page);
    const offered = tenant.getByText("Open", { exact: true });
    await expectToLightUp(page, "villager tenant");
    await expect(offered).toBeVisible();
    await tenant.click();
    await expect(tenant.locator(".plate-trade")).toHaveText("Tenant");
    // From inside the cage, over his head as with everybody.
    await expect.poll(said, DRAWN).toMatchObject([{ by: "tenant", isWhole: true, isOverThem: true }]);
    await expect(page.getByTestId("spoken")).toHaveCount(0, DRAWN);
    // It is as shut as it was, so they may try again.
    await expect(offered).toBeVisible();
    await switchDrollery(page, "The tenant");
    await expect(tenant).toHaveCount(0);
  });

  test("the devil of Hell's customs sits at his desk by the gate with nobody to stop, and says something official to whoever clicks him", async ({ page }) => {
    await openCamp(page);
    const devil = villager(page, "customs-devil");
    await expect(devil).toHaveCount(0);
    await switchDrollery(page, "Hell's customs stay");
    await expect(devil).toHaveCount(1);
    await atRest(devil);
    const said = await noteWords(page);
    await devil.click();
    await expect(devil.locator(".plate-trade")).toHaveText("Customs of Hell");
    await expect.poll(said, DRAWN).toMatchObject([{ by: "customs-devil", isWhole: true, isOverThem: true }]);
  });

  test("a fighter given a wound by hand lies in the bed at the bonesetter's, and once healed for gold gets up and walks back, and the player goes along", async ({ page }) => {
    // Who wants no motion sees everybody in their new place at once.
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openCamp(page);
    const fighter = scene(page).locator("[data-fighter]").last();
    const seen = await watchFromTent(page);
    const now = async () => (await seen()).at(-1) ?? Number.NaN;
    await expect.poll(now).toBeGreaterThan(0);
    const before = await now();
    await fighter.click();
    const statuses = page.getByTestId("statuses");
    await page.getByRole("button", { name: "Status", exact: true }).click();
    await statuses.getByRole("button", { name: "Cracked skull" }).click();
    await statuses.getByRole("button", { name: "Save" }).click();
    await expect.poll(now, WALKED).toBeLessThan(before / 2);
    await expect(fighter).toBeInViewport({ ...WHOLE, ...WALKED });

    await page.emulateMedia({ reducedMotion: "no-preference" });
    const [inBed, framesBefore] = [await now(), (await seen()).length];
    await page.getByRole("button", { name: "Heal · 75 gold" }).click();
    await expect.poll(now, WALKED).toBeGreaterThan(inBed + (before - inBed) * WELL_ON_THE_WAY);
    await expect(fighter).toBeInViewport({ ...WHOLE, ...WALKED });
    const back = (await seen()).slice(framesBefore);
    expect(Math.max(...back.map((away, index) => away - (back[index - 1] ?? inBed)))).toBeLessThan((before - inBed) * A_STEP);
  });

  test("a fighter given death by hand is buried in the cemetery, where the grave tells how they died and opens their card, and rises from it once brought back", async ({ page }) => {
    // They lie in their grave at once: how they are carried there the test below watches.
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openCamp(page);
    const fighter = scene(page).locator("[data-fighter]").last();
    const id = (await fighter.getAttribute("data-fighter")) ?? "";
    const grave = scene(page).locator(`[data-grave="${id}"]`);
    const statuses = page.getByTestId("statuses");
    const dead = statuses.getByRole("button", { name: "Dead" });
    const save = statuses.getByRole("button", { name: "Save" });
    const foldStatuses = page.getByRole("button", { name: "Status", exact: true });
    const figure = page.locator(".fighter-card-figure");
    await fighter.click();
    await expect(figure.locator("img")).toBeVisible(DRAWN);
    const inHealth = await figure.locator("img").getAttribute("src");
    // One who dies of a wound is shown as they stood before it.
    await foldStatuses.click();
    await statuses.getByRole("button", { name: "Cracked skull" }).click();
    await save.click();
    // In so low a window the figure has no room beside the statuses.
    await foldStatuses.click();
    await expect(figure.locator("img")).not.toHaveAttribute("src", inHealth ?? "", DRAWN);
    await foldStatuses.click();
    await dead.click();
    await save.click();
    // The player is taken to the grave, dug for whoever they had picked.
    await expect(grave).toBeInViewport({ ...WHOLE, ...WALKED });
    await expect(scene(page).locator(`[data-fighter="${id}"]`)).toHaveCount(0);
    await page.getByRole("button", { name: "Close" }).click();
    await expect(page.locator("[data-fighter-card]")).toHaveCount(0);
    await expect(scene(page)).toHaveAttribute("data-state", "ready", DRAWN);
    await page.mouse.move(CORNER.x, CORNER.y);
    await atRest(grave);
    await expect(page).toHaveScreenshot("cemetery-3d.png", { ...KIT_LAYOUT, ...DRAWN });
    const written = grave.locator(".plate-trade");
    await expectToLightUp(page, `grave ${id}`);
    await expect(written).toBeVisible();
    const epitaph = (await written.textContent()) ?? "";
    await grave.click();
    await expect(page.locator("[data-fighter-card]")).toHaveAttribute("data-fighter-card", id);
    await expect(page.getByTestId("epitaph")).toHaveText(epitaph);
    // Statuses stay unfolded, as they were left.
    await expect(dead).toBeVisible();
    await foldStatuses.click();
    await expect(figure.locator("img")).toBeVisible(DRAWN);
    await expect(figure).toHaveCSS("filter", /grayscale\(1\)/);
    await foldStatuses.click();
    await dead.click();
    await save.click();
    await expect(scene(page).locator(`[data-fighter="${id}"]`)).toBeInViewport(WALKED);
    await expect(grave).toHaveCount(0);
  });

  test("the priest says over whoever is buried that they were the best, before the eyes of the player, who is taken to the grave", async ({ page }) => {
    // The grave is dug and they are carried there first, which takes minutes, and only the words are looked at.
    await goAt("quick", page);
    await hurry(page, 4);
    await openCamp(page);
    const said = await noteWords(page);
    await scene(page).locator("[data-fighter]").last().click();
    const statuses = page.getByTestId("statuses");
    await page.getByRole("button", { name: "Status", exact: true }).click();
    await statuses.getByRole("button", { name: "Dead" }).click();
    await statuses.getByRole("button", { name: "Save" }).click();
    await page.getByRole("button", { name: "Close" }).click();
    await expect.poll(said, BURIED).toMatchObject([{ by: "priest", words: "She was the best of us.", isWhole: true, isOverThem: true }]);
  });
});

test("a band comes home from a battle out of the gate of Hell, also when the page is loaded anew before the player sees that, whoever died carried behind the others, while the player goes about the camp, and all are where they belong once it is opened again", async ({ page }) => {
  await page.setViewportSize(SMALL_WINDOW);
  // By these dice the first quick battle kills the leader.
  await openCamp(page, "Mad Meg's mob", LEADER_FALLS.seed);
  const id = (await band(page).first().getAttribute("data-fighter")) ?? "";
  const downTheScreen = async (somebody: Locator) => (await somebody.boundingBox())?.y ?? Number.NaN;
  await chooseMission(page, "Plunder the sunken farm");
  await page.getByRole("button", { name: "Quick battle" }).click();
  const saved = page.waitForResponse(isSave);
  await (await learnAll(page, DRAWN)).getByRole("button", { name: "Back to camp" }).click();
  await saved;
  // A phone drops a page it needs the room of, and loads it again.
  await page.reload();
  await expect(scene(page)).toHaveAttribute("data-state", "ready", DRAWN);
  // Nobody is back in their place yet: the first one seen is far up the road.
  const others = band(page).filter({ visible: true });
  await expect(others.first()).toBeInViewport(WALKED);
  const first = band(page).and(page.locator(`[data-fighter="${await others.first().getAttribute("data-fighter")}"]`));
  const [dead, grave] = [scene(page).locator(`[data-body="${id}"]`), scene(page).locator(`[data-grave="${id}"]`)];
  // The viewer stands near the gate for as long as the band is met there, so nobody is where they were on the screen once that is over: a player who has seen enough of it goes back to the camp.
  await page.keyboard.press("Escape");
  await atRest(scene(page).getByRole("button", { name: "The gate of Hell" }));
  const setOut = await downTheScreen(first);
  await expect.poll(() => downTheScreen(first), WALKED).toBeGreaterThan(setOut + CARRIED_ON);
  await expect(dead).toBeInViewport(WALKED);
  const atTheGate = await downTheScreen(dead);
  await expect.poll(() => downTheScreen(dead), WALKED).toBeGreaterThan(atTheGate + CARRIED_ON);
  // The grave dug for them can be pointed at, and lights up, while they are still on their way there.
  await scene(page).getByRole("button", { name: "Go to the cemetery" }).click();
  await expect(covering(page, `grave ${id}`)).toBeInViewport(WALKED);
  await atRest(grave);
  await grave.hover();
  await expect(covering(page, `grave ${id}`)).toHaveClass(/pointed/);
  await expect(dead).toBeAttached();
  await scene(page).getByRole("button", { name: "Back to the camp" }).click();
  // Nothing in the camp waits for them.
  await house(page, "bonesetters-tent").click();
  await expect(card(page, "bonesetters-tent")).toBeVisible();

  await page.reload();
  await expect(scene(page)).toHaveAttribute("data-state", "ready", DRAWN);
  await expect(dead).toHaveCount(0);
  await expect(grave).toBeAttached();
  await expect(grave).not.toBeInViewport();
  expect(await downTheScreen(first)).toBeGreaterThan(setOut + BACK_IN_CAMP);
});

test("an admin has the missions without a death counted on a coffin lid by the cemetery's entrance, which stands there at once, in sight of whoever goes to the cemetery, and tells of them at a click", async ({ page }) => {
  await signInAs(page);
  await openCamp(page);
  const lid = scene(page).getByRole("button", { name: /^Missions without a death/ });
  await expect(lid).toHaveCount(0);
  await switchDrollery(page, "Missions without a death");
  await expect(lid).toHaveCount(1);
  await expect(scene(page)).toHaveAttribute("data-state", "ready", DRAWN);
  await scene(page).getByRole("button", { name: "Go to the cemetery" }).click();
  await expect(lid).toBeInViewport({ ...WHOLE, ...WALKED });
  await atRest(lid);
  await lid.click();
  const told = page.getByRole("article", { name: "Missions without a death" });
  await expect(told).toContainText("0");
  await expect(told).toBeInViewport(WHOLE);
  await page.mouse.move(0, 0);
  await expect(told).toHaveScreenshot("missions-without-a-death.png", KIT_CARD_LAYOUT);
  await page.keyboard.press("Escape");
  await expect(told).toBeHidden();
});

test("the player goes to the cemetery by dragging the camp sideways or by its sign, and back by the camp's", async ({ page }) => {
  await openCamp(page);
  const toCemetery = scene(page).getByRole("button", { name: "Go to the cemetery" });
  const toCamp = scene(page).getByRole("button", { name: "Back to the camp" });
  await expect(toCemetery).toBeInViewport(WHOLE);
  await expect(toCamp).toBeHidden();
  await toCemetery.click();
  await expect(toCamp).toBeInViewport({ ...WHOLE, ...WALKED });
  await toCamp.click();
  await expect(toCamp).toBeHidden(WALKED);
  // By dragging, a sweep at a time.
  await expect(async () => {
    await page.mouse.move(DRAG, BARE.y);
    await page.mouse.down();
    await page.mouse.move(DRAG * 3, BARE.y, { steps: 10 });
    await page.mouse.up();
    await expect(toCamp).toBeVisible({ timeout: 1000 });
  }).toPass(WALKED);
});

test("the player walks up the road to the gate by wheel, and back by dragging", async ({ page }) => {
  await openCamp(page);
  const start = await plateDown(page, "gaping-jaw");
  const away = async () => Math.abs((await plateDown(page, "gaping-jaw")) - start);
  await house(page, "bonesetters-tent").click();
  await page.mouse.move(BARE.x, BARE.y);
  await page.mouse.wheel(0, -PUSH);
  await expect.poll(away, WALKED).toBeGreaterThan(WALKED_ON);
  await atRest(plate(page, "gaping-jaw"));
  const walked = await away();
  await page.mouse.down();
  await page.mouse.move(BARE.x, BARE.y - DRAG, { steps: 10 });
  await page.mouse.up();
  await expect.poll(away, WALKED).toBeLessThan(walked);
  // Walking on is no click beside the building picked.
  await expect(card(page, "bonesetters-tent")).toBeVisible();
});

/** How large a fighter is seen, in pixels from head to foot. */
async function heightOf(fighter: Locator): Promise<number> {
  return (await fighter.boundingBox())?.height ?? Number.NaN;
}

test("the player raises the camera and lowers it with the wheel and Ctrl held, goes up to a fighter with the wheel alone, looks at them from the side with the right button and the keys, and comes back out to where they came in", async ({ page }) => {
  await openCamp(page);
  const hint = page.locator("[data-way]");
  await expect(hint).toHaveCount(4);
  const leader = band(page).first();
  const [tall, tent] = [await heightOf(leader), await plateDown(page, "bonesetters-tent")];

  // From higher, what stands up the road is seen further down in the picture, and from lower further up.
  const jaw = await plateDown(page, "gaping-jaw");
  await page.mouse.move(BARE.x, BARE.y);
  await page.keyboard.down("Control");
  await page.mouse.wheel(0, PUSH);
  await expect.poll(() => plateDown(page, "gaping-jaw"), WALKED).toBeGreaterThan(jaw + WALKED_ON);
  await page.mouse.wheel(0, -PUSH * 3);
  await expect.poll(() => plateDown(page, "gaping-jaw"), WALKED).toBeLessThan(jaw - WALKED_ON / 2);
  await page.keyboard.up("Control");
  // The wheel turned back leads to where they came in from there too.
  await page.mouse.wheel(0, PUSH * 8);
  await expect.poll(async () => Math.abs((await plateDown(page, "gaping-jaw")) - jaw), WALKED).toBeLessThan(1);
  await atRest(leader);

  await leader.hover();
  // The mouse stays where it is, and the fighter comes to the middle of the picture.
  await page.mouse.wheel(0, -PUSH * 2);
  await expect.poll(() => heightOf(leader), WALKED).toBeGreaterThan(tall * 3);
  await expect(leader).toBeInViewport({ ratio: 0.9 });

  /** How far to the right of them a building up the road is seen: less, the further to the right the player looks. */
  const beside = async () => ((await plate(page, "gaping-jaw").boundingBox())?.x ?? Number.NaN) - ((await leader.boundingBox())?.x ?? Number.NaN);
  await atRest(leader);
  const ahead = await beside();
  await page.mouse.move(BARE.x, BARE.y);
  await page.mouse.down({ button: "right" });
  await page.mouse.move(BARE.x + TURN, BARE.y, { steps: 5 });
  await page.mouse.up({ button: "right" });
  await expect.poll(beside, WALKED).toBeLessThan(ahead - WALKED_ON);
  await expect(leader).toBeInViewport({ ratio: 0.9 });
  await page.keyboard.down("KeyQ");
  await expect.poll(beside, WALKED).toBeGreaterThan(ahead + WALKED_ON);
  await page.keyboard.up("KeyQ");
  await expect(leader).toBeInViewport({ ratio: 0.9 });
  // What the player has done by now they needn't be told.
  await expect(hint).toHaveCount(1);

  await page.mouse.wheel(0, PUSH * 5);
  await expect.poll(async () => Math.abs((await plateDown(page, "bonesetters-tent")) - tent), WALKED).toBeLessThan(1);
  await atRest(leader);
  expect(await heightOf(leader)).toBeCloseTo(tall, 0);
});

test("the player walks up to the half of the gate that the missions are nailed to, reads them there, and walks back", async ({ page }) => {
  await openCamp(page, "Landsknecht company");
  const board = page.getByTestId("board-screen");
  const start = await plateDown(page, "bell-of-alarms");
  const sheetSeen = await watchSheet(page);
  const drawings = await drawingsWhile(page, async () => {
    await scene(page).getByRole("button", { name: "Missions" }).click();
    await expect(board).toHaveAttribute("data-reading", "there", WALKED);
    await expect.poll(async () => (await sheetSeen()).at(-1)?.reading).toBe("there");
  });
  await expect(board.locator("[data-mission]")).toHaveCount(3);
  // Only the camp behind the sheets is drawn over and over on the way: each sheet, words and all, is drawn once and then moved.
  const [, ...sheets] = drawings;
  expect(sheets.filter((pieces) => pieces > DRAWN_ONCE)).toEqual([]);
  // One set of sheets came nearer: the one to be read was there while still too small for it, and from then on in every frame until it was read.
  const frames = await sheetSeen();
  const nearer = frames.slice(frames.findIndex(({ opacity }) => opacity === 1));
  expect(nearer[0]?.wide).toBeLessThan((nearer.at(-1)?.wide ?? Number.NaN) / STILL_SMALLER);
  expect(nearer.map(({ wide }) => wide)).toEqual(nearer.map(({ wide }) => wide).sort((a, b) => a - b));
  expect(nearer.filter(({ opacity }) => opacity !== 1)).toEqual([]);
  // The camp is still there behind the sheets, and nothing in it asks to be read.
  await expect(scene(page).locator("canvas")).toBeVisible();
  await expect(scene(page).locator("[data-plot]").first()).toHaveCSS("opacity", "0");
  await page.mouse.move(0, 0);
  await expect(page).toHaveScreenshot("missions-3d.png", { ...KIT_LAYOUT, ...DRAWN });

  // A click between the sheets, on the planks, is none beside the board; one beside it leads back, as its button does.
  await expect(board.getByRole("button", { name: "Back to camp" })).toBeVisible();
  const [one, next] = await board.locator("[data-mission]").evaluateAll((all) => all.map((sheet) => sheet.getBoundingClientRect()).map(({ left, right, top, height }) => ({ left, right, middle: top + height / 2 })));
  await page.mouse.click((one!.right + next!.left) / 2, one!.middle);
  await expect(board).toHaveAttribute("data-reading", "there");
  await page.mouse.click(BESIDE_THE_BOARD.x, BESIDE_THE_BOARD.y);
  await expect(board).toBeHidden(WALKED);
  const atStart = () => expect.poll(async () => Math.abs((await plateDown(page, "bell-of-alarms")) - start), WALKED).toBeLessThan(1);
  await atStart();

  // Straight back to the camp from picking a team, no board of missions is in the way.
  await scene(page).getByRole("button", { name: "Missions" }).click();
  await expect(board).toHaveAttribute("data-reading", "there", WALKED);
  await (await readMission(page)).getByRole("button", { name: "Take it" }).click();
  await page.getByRole("button", { name: "Back to camp" }).click();
  await expect(page.getByTestId("camp-screen")).toBeVisible();
  expect(await board.count()).toBe(0);
  await atStart();

  // As from any building, the wheel leads away from the board, over a sheet too, and the player goes on from near it; turned the other way it changes nothing there.
  await scene(page).getByRole("button", { name: "Missions" }).click();
  await expect(board).toHaveAttribute("data-reading", "there", WALKED);
  await page.mouse.move(one!.left + SHEET_EDGE, one!.middle);
  await page.mouse.wheel(0, -PUSH);
  await expect(board).toHaveAttribute("data-reading", "there");
  await page.mouse.wheel(0, PUSH);
  await expect(board).toBeHidden(WALKED);
  await atRest(plate(page, "bell-of-alarms"));
  expect(Math.abs((await plateDown(page, "bell-of-alarms")) - start)).toBeGreaterThan(WALKED_ON);
});

test("the relics a band carried out of hell stand in its Reliquary once that is built, and nowhere before; from near each tells what it is", async ({ page }) => {
  await page.route("**/api/games/*", async (route) => {
    if (route.request().method() !== "GET") return route.fallback();
    const response = await route.fetch();
    return route.fulfill({ response, json: withRelic(await response.text()) });
  });
  const seen: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes(RELIC.model)) seen.push(request.url());
  });
  await openCamp(page);
  expect(seen).toEqual([]);
  await plate(page, "reliquary").click();
  await card(page, "reliquary").getByRole("button", { name: /Build/ }).click();
  await expect.poll(() => seen, BUILT).toHaveLength(1);

  // Seen from far enough for all of it while it is built, and from near once it stands.
  await expect(scene(page)).toHaveAttribute("data-state", "ready", BUILT);
  const relic = scene(page).locator(`[data-relic="${RELIC.id}"]`);
  await expect(relic).toHaveCount(1, WALKED);
  await expect(relic).toHaveText(/Arm of St\. Christopher/);
  // From near the Reliquary's surroundings are in every corner, so the mouse comes from the card.
  const beside = await atRest(card(page, "reliquary"));
  await expectToLightUp(page, "relic reliquary 0", { x: beside.x + beside.width / 2, y: beside.y + beside.height / 2 });
  // The mouse need only be in its window, right beside the frame, for it to be lit and named.
  const window = await placeOf(page, "relic reliquary 0");
  await page.mouse.move(window.x + window.width * 0.1, window.y + window.height * 0.4);
  await expect(covering(page, "relic reliquary 0")).toHaveClass(/pointed/);
  await expect(relic.locator(".plate")).toHaveCSS("opacity", "1");
  // A click there, where the mouse is now, has its story told in place of the Reliquary's card. Escape leads back to that card, and from there to where the player came in, too far off to tell relics apart.
  await page.mouse.down();
  await page.mouse.up();
  const story = page.locator(`[data-relic-sheet="${RELIC.id}"]`);
  await expect(story.getByRole("heading")).toHaveText(/Arm of St\. Christopher/);
  await expect(story.locator(".quest-tale")).not.toBeEmpty();
  await expectPicturesShown(story.locator("img"));
  await expectToFit(page, "a relic's story");
  await page.setViewportSize(WINDOW);
  await expect(card(page, "reliquary")).toHaveCount(0);
  await expect(relic).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(story).toHaveCount(0);
  await expect(card(page, "reliquary")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(card(page, "reliquary")).toHaveCount(0);
  await expect(relic).toHaveCount(0, WALKED);
});

test("what the camp's dog has stolen, once an admin has switched that on, lies by his den, and a click on it tells whose it was", async ({ page }) => {
  await nobodyWalksOff(page);
  await signInAs(page);
  await openCamp(page);
  const [dog, brought] = [villager(page, "stray"), scene(page).locator("[data-find]")];
  await expect(dog).toHaveCount(1);
  await expect(brought, "by himself he may have been anywhere, but for a program he never has").toHaveCount(0);
  const switchErrand = async () => {
    await page.getByTestId("debug").getByRole("button", { name: "Debug" }).click();
    const tray = page.getByTestId("debug").getByRole("group", { name: "Debug" });
    await tray.getByRole("button", { name: "The dog steals from the stalls" }).click();
    const saved = page.waitForResponse(isSave);
    await tray.getByRole("button", { name: "Save" }).click();
    await saved;
  };
  await switchErrand();

  // Whoever comes in finds something there that he brought meanwhile.
  await page.reload();
  await expect(scene(page)).toHaveAttribute("data-state", "ready", DRAWN);
  await expect(brought).toHaveCount(1);
  await expectToLightUp(page, "find 0");
  await page.mouse.down();
  await page.mouse.up();
  const story = page.locator("[data-find-sheet]");
  const name = await story.getByRole("heading").innerText();
  await expect(brought).toContainText(name);
  await expect(story.locator(".quest-tale")).not.toBeEmpty();
  await expectPicturesShown(story.locator("img"));
  await expectToFit(page, "the story of what the dog brought");
  await page.setViewportSize(WINDOW);
  await page.keyboard.press("Escape");
  await expect(story).toHaveCount(0);

  // It stays there once he steals no more, even when the player comes back another day, in a new tab.
  await switchErrand();
  await page.evaluate(() => sessionStorage.clear());
  await page.reload();
  await expect(scene(page)).toHaveAttribute("data-state", "ready", DRAWN);
  await expect(brought).toHaveCount(1);
  await expect(brought).toContainText(name);
});

test("whoever a card is about is turned round by a drag, and is seen from another side the further it goes", async ({ page }) => {
  await openCamp(page);
  await band(page).first().click();
  const figure = page.locator(".fighter-card-figure");
  await expectPicturesShown(figure.locator("img"));
  const { x, y, width, height } = await atRest(figure);
  const [across, down] = [x + width / 2, y + height / 2];
  const turned = figure.locator("canvas");
  const seen = () => turned.evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL());
  await page.mouse.move(across, down);
  await expect(turned, "nothing changes until they are dragged").toHaveCount(0);
  await page.mouse.down();
  await page.mouse.move(across + TURN, down);
  await expect(turned).toBeVisible(DRAWN);
  const aside = await seen();
  await page.mouse.move(across + TURN * 2, down);
  await expect.poll(seen, DRAWN).not.toBe(aside);
  await page.mouse.up();
  const round = await seen();
  await page.mouse.move(across, down);
  expect(await seen(), "nobody turns once let go").toBe(round);
});

test.describe("seen in all its dots, as squares are counted in them", () => {
  test.use({ dotsAPixel: 1 });

  test("the camp, its fighters' pictures and the band among the games are pixel art", async ({ page }) => {
    await openCamp(page);
    const picture = page.locator(".fighter-card-figure img");
    const pictureInSquares = async () => inSquaresOf(page, (await picture.getAttribute("src")) ?? "", PIXEL);
    await band(page).first().click();
    await expectPicturesShown(picture);
    await expect.poll(pictureInSquares, DRAWN).toBe(1);
    await expect(page.locator(".fighter-card .person-stage"), "so is the sheet they stand on").toHaveClass(/piece-in-pixels/);

    // The band before Hell, among the player's games, is drawn alike.
    await page.goto("/games");
    const inList = page.locator("[data-game] img").first();
    await expect.poll(async () => inSquaresOf(page, (await inList.getAttribute("src")) ?? "", PIXEL), DRAWN).toBe(1);
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(scene(page)).toHaveAttribute("data-state", "ready", DRAWN);
    const campInSquares = async () => inSquaresOf(page, shownAs(await page.screenshot(BARE_CAMP)), PIXEL);
    await expect.poll(campInSquares, DRAWN).toBe(1);
    await expectToLightUp(page, "missions");
    // What stands in the camp can be clicked, and the missions are read before a board drawn like the rest.
    await plate(page, "gaping-jaw").click();
    await expect(card(page, "gaping-jaw")).toBeVisible();
    await page.keyboard.press("Escape");
    await atRest(plate(page, "gaping-jaw"));
    await scene(page).getByRole("button", { name: "Missions" }).click();
    const board = page.getByTestId("board-screen");
    await expect(board).toHaveAttribute("data-reading", "there", WALKED);
    await expect(board.locator("[data-mission] canvas").first()).toBeVisible();
    expect(await campInSquares()).toBe(1);
  });
});

/** Clicks something in the camp, and gives how many pictures the card it opens has, and how many of them are still to come, in the first frame that shows it. */
const opensWith = (thing: Locator) =>
  thing.evaluate((button: HTMLElement) => {
    button.click();
    const opened = document.querySelector(".camp-hud .camp-card");
    if (!opened) throw new Error("No card opened");
    return new Promise<{ readonly pictures: number; readonly toCome: number }>((resolve) =>
      // Says that something is in sight as soon as the first frame with it is laid out.
      new IntersectionObserver((_, sight) => {
        sight.disconnect();
        resolve({ pictures: opened.querySelectorAll("img").length, toCome: opened.querySelectorAll(".picture-pending").length });
      }).observe(opened)
    );
  });

test.describe("pictures on cards, which are taken live", () => {
  test.use({ viewport: SMALL_WINDOW });

  // On a machine with a graphics card, that is: hardly anything is drawn, and nobody looks at what is in the pictures.
  test.beforeEach(async ({ page }) => {
    await goAt("quick", page);
  });

  test("are all there in the first frame of a card, as the camp takes them while the player looks about", async ({ page }) => {
    await openCamp(page);
    await expect(page.getByTestId("camp-screen")).toHaveAttribute("data-cards", "ready", DRAWN);
    const hires = await opensWith(scene(page).locator(".camp-hire"));
    expect(hires).toEqual({ pictures: await page.locator("[data-recruit]").count(), toCome: 0 });
    // With everybody's weapons beside them.
    for (const thing of [page.locator("[data-recruit]").first(), band(page).first()]) {
      const { pictures, toCome } = await opensWith(thing);
      expect(pictures).toBeGreaterThan(0);
      expect(toCome).toBe(0);
    }
  });

  test("come all at once on a card opened before they are ready", async ({ page }) => {
    await openCamp(page);
    // Noted by the page itself, as those that come one after another may do so faster than a test looks.
    await page.evaluate(() => {
      const seen = new Set<number>();
      const note = () => seen.add(document.querySelectorAll(".hire-card img").length);
      new MutationObserver(() => setTimeout(note)).observe(document.body, { childList: true, subtree: true });
      Object.assign(window, { picturesSeen: seen });
    });
    await scene(page).locator(".camp-hire").dispatchEvent("click");
    const hires = page.locator("[data-recruit]");
    await expect(hires.locator("img")).toHaveCount(await hires.count(), DRAWN);
    await expectPicturesShown(hires.locator("img"));
    expect(await page.evaluate(() => [...(window as unknown as { picturesSeen: Set<number> }).picturesSeen])).toEqual([0, await hires.count()]);
  });
});

test("the 3D camp fits a laptop's window", async ({ page }) => {
  await openCamp(page);
  await expectToFit(page, "the camp");
});
