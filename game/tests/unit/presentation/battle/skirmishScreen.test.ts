// @vitest-environment jsdom
import { NullEngine } from "@babylonjs/core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Skirmish } from "../../../../src/application/battle/skirmish";
import { composeSkirmish } from "../../../../src/composition/composeSkirmish";
import { SeededRandom } from "../../../../src/infrastructure/random/seededRandom";
import { modelPath } from "../../../../src/presentation/battle/modelCatalogue";
import type { ModelUrl } from "../../../../src/presentation/battle/modelCatalogue";
import { SkirmishScreen } from "../../../../src/presentation/battle/skirmishScreen";
import { LOOTING_HELL } from "../../../../src/themes/lootingHell/lootingHellTheme";
import { tinyFigure } from "../../admin/stage/tinyModels";
import { deathClipsOnly } from "../../../../src/presentation/battle/babylon/fallShow";
import type { FallShowFactory } from "../../../../src/presentation/battle/babylon/fallShow";
import type { Point } from "../../../../src/domain/battle/point";
import { stillAir } from "../../../../src/presentation/battle/babylon/atmosphere/boardAtmosphere";
import { FlatSurfaces } from "../../../../src/presentation/battle/babylon/flatSurfaces";
import { AS_MADE } from "../../../../src/presentation/battle/babylon/artStyle";

/** Every body is the tiny figure; nothing else has a model, so props are stand-ins. */
const modelUrl: ModelUrl = (collection, id) => (collection === "bodies" ? modelPath(collection, id) : null);
const read = (url: string) => (url.startsWith("models/bodies/") ? Promise.resolve(tinyFigure()) : Promise.reject(new Error("no such file")));
/** The canvas's size in the tests: jsdom lays nothing out. */
const WIDTH = 800;
const HEIGHT = 600;

let root: HTMLElement;
let screen: SkirmishScreen;
let skirmish: Skirmish;

/** Opens a skirmish on a fresh screen, its fighters falling as the given show makes them. */
function open(falls: FallShowFactory): void {
  root = document.createElement("div");
  document.body.append(root);
  screen = new SkirmishScreen(root, () => new NullEngine(), read, modelUrl, { surfaces: (scene) => new FlatSurfaces(scene), falls, atmosphere: stillAir });
  skirmish = composeSkirmish({ view: screen, random: new SeededRandom(4), randomFor: (seed) => new SeededRandom(seed) });
  screen.connect(skirmish);
  skirmish.start();
  const canvas = root.querySelector("canvas") as HTMLCanvasElement;
  Object.defineProperty(canvas, "clientWidth", { value: WIDTH });
  Object.defineProperty(canvas, "clientHeight", { value: HEIGHT });
}

/** Closes the screen and opens another, so a test can choose how fighters fall. */
function reopen(falls: FallShowFactory): void {
  screen.dispose();
  root.remove();
  open(falls);
}

beforeEach(() => open(deathClipsOnly));

afterEach(() => {
  screen.dispose();
  root.remove();
});

const button = (name: string | RegExp, within: ParentNode = root) => [...within.querySelectorAll("button")].find((candidate) => (typeof name === "string" ? candidate.textContent === name : name.test(candidate.textContent ?? ""))) as HTMLButtonElement;
const panel = (side: string) => root.querySelector(`[data-side="${side}"]`) as HTMLElement;
const canvas = () => root.querySelector("canvas") as HTMLCanvasElement;

/** Draws frames until every model has loaded and the screen says it is ready. */
async function untilReady(): Promise<void> {
  for (let tries = 0; tries < 10 && root.querySelector(".skirmish")?.getAttribute("data-state") !== "ready"; tries += 1) {
    screen.frame(0.016);
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  expect(root.querySelector(".skirmish")?.getAttribute("data-state")).toBe("ready");
}

function pointer(type: string, x: number, y: number, more: PointerEventInit = {}): void {
  const event = new PointerEvent(type, { bubbles: true, button: 0, isPrimary: true, ...more });
  Object.defineProperty(event, "offsetX", { value: x });
  Object.defineProperty(event, "offsetY", { value: y });
  canvas().dispatchEvent(event);
}

const key = (type: string, code: string) => canvas().dispatchEvent(new KeyboardEvent(type, { code, bubbles: true }));

const boardButton = () => root.querySelector(".board-picker .tray-button") as HTMLButtonElement;

describe("the skirmish screen", () => {
  it("names the board in the bar, shows a panel for each side and a hint, and is ready once the board is drawn", async () => {
    expect(root.querySelector(".skirmish")?.getAttribute("data-state")).toBe("loading");
    expect(boardButton().textContent).toContain(LOOTING_HELL.battlefield!.terrains[0]!.name);
    expect(panel("south")).not.toBeNull();
    expect(panel("north")).not.toBeNull();
    expect(root.querySelector('[data-testid="hint"]')?.textContent).toBeTruthy();
    await untilReady();
  });

  it("shows the frame rate once it has counted frames for a moment", () => {
    const meter = root.querySelector('[data-testid="frame-rate"]') as HTMLElement;
    screen.frame(0.1);
    expect(meter.textContent).toBe("");
    for (let frame = 0; frame < 5; frame++) screen.frame(0.1);
    expect(meter.textContent).toContain("FPS");
  });

  it("passes on what the player clicks in the panels", async () => {
    (panel("south").querySelector(".recruit-card") as HTMLButtonElement).click();
    expect(skirmish.state.fighters).toHaveLength(1);
    expect(panel("south").querySelectorAll(".fighter-chip")).toHaveLength(1);
    // Its wounds show, none lost yet.
    const { wounds } = skirmish.state.fighters[0]!;
    expect(panel("south").querySelector(".fighter-chip .chip-wounds")?.getAttribute("aria-label")).toBe(`${wounds} of ${wounds} wounds`);
    (panel("south").querySelector(".fighter-chip") as HTMLButtonElement).click();
    expect(skirmish.selection.size).toBe(1);
    button("Computer", panel("south")).click();
    expect(skirmish.selection.size).toBe(0);
    button("Clear", panel("south")).click();
    expect(skirmish.state.fighters).toHaveLength(0);
    boardButton().click();
    expect(root.querySelectorAll(".terrain-choice")).toHaveLength(LOOTING_HELL.battlefield!.terrains.length);
    const other = root.querySelectorAll<HTMLButtonElement>(".terrain-choice:not(.chosen)")[0]!;
    other.click();
    expect(boardButton().textContent).toContain(other.textContent);
    expect(root.querySelectorAll(".terrain-choice")).toHaveLength(0);
    const board = skirmish.state.board;
    button("New board").click();
    expect(skirmish.state.board).not.toBe(board);
    button("Fight").click();
    expect(button("Pause")).toBeDefined();
  });

  it("chooses a fighter clicked on the board, sends it to the ground clicked, and tags it by name", async () => {
    skirmish.setUp({ terrainId: "open-field", warbands: new Map(), fighters: 2 });
    await untilReady();
    const [mine] = skirmish.state.fighters;
    // Find where the fighter stands on the screen by trying clicks down the screen's middle column and nearby.
    let chosen = false;
    for (let y = HEIGHT - 10; y > 0 && !chosen; y -= 8) {
      for (let x = 0; x < WIDTH && !chosen; x += 16) {
        pointer("pointerdown", x, y);
        pointer("pointerup", x, y);
        chosen = skirmish.selection.has(mine!.id);
      }
    }
    expect(chosen).toBe(true);
    screen.frame(0.016);
    expect(root.querySelectorAll('[data-testid="fighter-tag"]')).toHaveLength(1);
    expect(root.querySelector('[data-testid="fighter-tag"] .wound-dots')?.getAttribute("aria-label")).toBe(`${mine!.wounds} of ${mine!.wounds} wounds`);
    pointer("pointerdown", WIDTH / 2, HEIGHT / 2);
    pointer("pointerup", WIDTH / 2, HEIGHT / 2);
    expect(skirmish.state.fighters.find((fighter) => fighter.id === mine!.id)?.order.type).toBe("moveTo");
    key("keydown", "Escape");
    screen.frame(0.016);
    expect(root.querySelectorAll('[data-testid="fighter-tag"]')).toHaveLength(0);
  });

  it("drops a bomb where the board is clicked once Bomb is pressed, and shows it going off", async () => {
    const blasts: Point[] = [];
    reopen((scene, crowd) => ({ ...deathClipsOnly(scene, crowd), blast: (at) => void blasts.push(at) }));
    skirmish.setUp({ terrainId: null, warbands: new Map(), fighters: 2 });
    await untilReady();
    skirmish.handle({ type: "selectSide", sideId: "south" });
    button("Bomb").click();
    expect(button("Bomb").getAttribute("aria-pressed")).toBe("true");
    expect(root.querySelector(".skirmish")?.classList.contains("bombing")).toBe(true);
    pointer("pointerdown", WIDTH / 2, HEIGHT / 2);
    pointer("pointerup", WIDTH / 2, HEIGHT / 2);
    expect(blasts).toHaveLength(1);
    expect(skirmish.state.fighters.find((fighter) => fighter.sideId === "south")?.order.type).toBe("hold");
    button("Bomb").click();
    expect(root.querySelector(".skirmish")?.classList.contains("bombing")).toBe(false);
    // Once the screen is closed, a bomb no longer reaches it.
    screen.dispose();
    skirmish.handle({ type: "armBomb" });
    skirmish.handle({ type: "pointAtGround", at: { x: 1, z: 1 } });
    expect(blasts).toHaveLength(1);
    open(deathClipsOnly);
  });

  it("turns the camera rather than clicking when a press drags, and clicks off the board do nothing", async () => {
    skirmish.setUp({ terrainId: null, warbands: new Map(), fighters: 2 });
    await untilReady();
    skirmish.handle({ type: "selectSide", sideId: "south" });
    pointer("pointerdown", WIDTH / 2, HEIGHT / 2);
    pointer("pointerup", WIDTH / 2 + 40, HEIGHT / 2);
    pointer("pointerup", WIDTH / 2, HEIGHT / 2);
    // The sky above the board's far corner.
    pointer("pointerdown", 2, 2);
    pointer("pointerup", 2, 2);
    // The player's fighter was never ordered anywhere (the computer's goes after it on its own).
    expect(skirmish.state.fighters.find((fighter) => fighter.sideId === "south")?.order.type).toBe("hold");
    canvas().dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
  });

  it("takes two fingers for a turn of the camera, even when one lifts where the other landed", async () => {
    skirmish.setUp({ terrainId: null, warbands: new Map(), fighters: 2 });
    await untilReady();
    skirmish.handle({ type: "selectSide", sideId: "south" });
    pointer("pointerdown", WIDTH / 2 - 100, HEIGHT / 2, { pointerId: 1 });
    pointer("pointerdown", WIDTH / 2, HEIGHT / 2, { pointerId: 2, isPrimary: false });
    pointer("pointerup", WIDTH / 2, HEIGHT / 2, { pointerId: 1 });
    pointer("pointerup", WIDTH / 2 + 100, HEIGHT / 2, { pointerId: 2, isPrimary: false });
    expect(skirmish.state.fighters.find((fighter) => fighter.sideId === "south")?.order.type).toBe("hold");
  });

  it("pans, turns and zooms while a key is held, and pauses and resumes on Space", async () => {
    await untilReady();
    const { target, alpha, radius } = screen.stage.camera;
    const aim = target.clone();
    key("keydown", "KeyW");
    key("keydown", "KeyQ");
    key("keydown", "Equal");
    screen.frame(0.5);
    expect(screen.stage.camera.target.equals(aim)).toBe(false);
    expect(screen.stage.camera.alpha).toBeGreaterThan(alpha);
    expect(screen.stage.camera.radius).toBeLessThan(radius);
    key("keyup", "KeyW");
    key("keyup", "KeyQ");
    key("keyup", "Equal");
    const turned = screen.stage.camera.alpha;
    screen.frame(0.5);
    expect(screen.stage.camera.alpha).toBe(turned);
    key("keydown", "KeyD");
    canvas().dispatchEvent(new FocusEvent("blur"));
    screen.frame(0.5);
    key("keydown", "Space");
    expect(button("Pause")).toBeDefined();
    key("keydown", "Space");
    expect(button("Fight")).toBeDefined();
  });

  it("draws the battlefield in the look it starts in, and in each look the player picks, remembering it", () => {
    const remembered: string[] = [];
    const [asMade, painted] = [AS_MADE, { ...AS_MADE, id: "painted", name: "Painted", picture: "styles/painted/picture.jpg" }];
    screen.offerStyles([asMade, painted], painted, (id) => remembered.push(id));
    const look = () => root.querySelector(".skirmish")?.getAttribute("data-look");
    expect(look()).toBe("painted");
    (root.querySelector(".style-picker .tray-button") as HTMLButtonElement).click();
    (root.querySelector('[data-look="as-made"]') as HTMLButtonElement).click();
    expect(look()).toBe("as-made");
    expect(remembered).toEqual(["as-made"]);
  });
});
