// @vitest-environment jsdom
import type { Mesh } from "@babylonjs/core";
import { InternalTexture, InternalTextureSource, NullEngine, Vector3 } from "@babylonjs/core";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FieldPicture, FighterShown } from "../../../../../src/application/view/battle/battlePicture";
import type { BoardHighlights } from "../../../../../src/application/view/battle/boardHighlights";
import { NOTHING_LIT } from "../../../../../src/application/view/battle/boardHighlights";
import type { BoardPicture } from "../../../../../src/application/view/battle/boardPicture";
import { hexGridOf, hexesOver } from "../../../../../src/composition/battlefieldProviders";
import type { WatchedGround } from "../../../../../src/domain/battle/noticing";
import type { Point } from "../../../../../src/domain/battle/point";
import { PixelBoard } from "../../../../../src/presentation/battle/babylon/pixel/pixelBoard";
import type { PixelView } from "../../../../../src/presentation/battle/babylon/pixel/pixelCanvas";
import { PixelGround } from "../../../../../src/presentation/battle/babylon/pixel/pixelGround";
import { FLAT, PERSPECTIVE } from "../../../../../src/presentation/battle/babylon/pixel/pixelLens";
import type { PixelSetting } from "../../../../../src/presentation/battle/babylon/pixel/pixelSetting";
import { SightKeeper } from "../../../../../src/presentation/battle/boardSight";
import type { StageFrame } from "../../../../../src/presentation/battle/boardStage";
import type { ModelUrl } from "../../../../../src/presentation/battle/modelCatalogue";
import { modelPath } from "../../../../../src/presentation/battle/modelCatalogue";
import { BattleStage } from "../../../../../src/presentation/battle/stage/battleStage";
import { glowingPieces } from "../../../../../src/presentation/battle/stage/scenery/glowingPieces";
import { StoreysInView } from "../../../../../src/presentation/battle/storeysInView";
import { HexSpace } from "../../../../../src/rules/battle/hexSpace";
import { tinyFigure, tinyPart } from "../../../admin/stage/tinyModels";
import { propOf } from "../../../support/battleFixtures";
import { fieldOf, shownBoard, shownFighter } from "../../../support/battleShown";
import { PIXEL_SETTING } from "../../../support/boardLooks";
import { housed, TALL_HOUSE, TALL_HOUSE_PROPS } from "../../../support/houses";
import { fileAt } from "../../../support/publicFiles";

const WIDTH = 900;
const HEIGHT = 600;
const PIXEL_SIZE = 3;
/** Seconds to a frame. */
const STEP = 1 / 60;
const HOUSE = propOf("house", { width: 6, depth: 4, height: 5 }, { kind: "building" });
const FIRE = propOf("fire", { width: 0.7, depth: 0.7 }, { kind: "light", glow: "#ff8800", shape: "brazier", fires: [{ right: 0, front: 0, height: 1, width: 0.7 }] });
const LANTERN = propOf("lantern", { width: 0.3, depth: 0.3, height: 3 }, { kind: "light", glow: "#ffcc66", shape: "lamp-post", fires: [{ right: 0, front: 0.1, height: 2.7, width: 0.3 }] });
const ROCK = propOf("rock", {}, { kind: "rock", shape: "rock" });
const RIVER = propOf("river", { width: 4, depth: 3.4, height: 0.5 }, { kind: "wall", shape: "rock", liquids: [{ kind: "water", form: "stream", width: 4, depth: 2.6, height: 0 }] });
const PROPS = [HOUSE, FIRE, LANTERN, ROCK, RIVER];
const BOARD = shownBoard({
  pieces: [{ propId: "house", at: { x: 5, z: 12 }, turn: 1 }, { propId: "fire", at: { x: 10, z: 8 }, turn: 0 }, { propId: "lantern", at: { x: 14, z: 8 }, turn: 0 }, { propId: "rock", at: { x: 16, z: 14 }, turn: 0 }],
});
const DARK = NOTHING_LIT;
/** A real pixel fighter, with its picture and its face. */
const RIOTER = new Uint8Array(readFileSync(fileAt("models/pixel-fighters/mad-megs-mob.rioter.glb")));
const FILES: Record<string, Uint8Array> = { [modelPath("bodies", "man")]: tinyFigure(), [modelPath("parts", "club")]: tinyPart(), [modelPath("props", "house")]: tinyPart(6), [modelPath("pixel-fighters", "rioter")]: RIOTER };
const modelUrl: ModelUrl = (collection, id) => (modelPath(collection, id) in FILES ? modelPath(collection, id) : null);
const read = (url: string) => (FILES[url] ? Promise.resolve(FILES[url]) : Promise.reject(new Error("no such file")));

let engine: NullEngine;
let sights: SightKeeper;
let stage: BattleStage;
let drawnBy: PixelBoard;
let ground: PixelGround;

beforeEach(() => {
  engine = new NullEngine({ renderWidth: WIDTH, renderHeight: HEIGHT, textureSize: 512, deterministicLockstep: false, lockstepMaxSteps: 1 });
  const canvas = document.createElement("canvas");
  canvas.setPointerCapture = () => {};
  engine.getRenderingCanvas = () => canvas;
  // The null engine has no depth textures of its own.
  engine.createDepthStencilTexture = () => new InternalTexture(engine, InternalTextureSource.DepthStencil);
  sights = new SightKeeper();
});

/** Opens a stage that draws like this, its boards on the game's own ground, whose cells a test may look at. */
function open(view: PixelView, readModel = read, setting: Partial<PixelSetting> = {}): BattleStage {
  const onSlab: PixelSetting["ground"] = (scene, materials) => (ground = new PixelGround(scene, materials, hexesOver));
  drawnBy = new PixelBoard(engine, { read: readModel }, { ...PIXEL_SETTING, ground: onSlab, ...setting, ...view });
  return new BattleStage(drawnBy, modelUrl, sights);
}

afterEach(() => {
  stage.dispose();
  engine.dispose();
});

const scene = () => drawnBy.scene;
const drawn = (name: string) => (scene().getMeshByName(name) as Mesh | null)?.thinInstanceCount ?? 0;
/** How many of the ground's cells are lit in the mesh of this name. */
const lightsIn = (name: string) => [...((ground["cells"].find(({ mesh }) => mesh.name === name)?.["data"]) ?? [])].filter((value, index) => index % 4 === 1 && value > 0);
const litIn = (name: string) => lightsIn(name).length;
const camera = () => drawnBy.canvas.camera;

function frameOf(fighters: readonly FighterShown[], board: BoardPicture = BOARD, chosen: readonly string[] = []): StageFrame {
  const club = { model: modelPath("parts", "club"), bone: "socket_hand_r", fit: null, grown: { times: 1.3, longest: 1 } };
  return {
    field: fieldOf(fighters, { board, active: new Set(chosen) }),
    props: PROPS,
    figureOf: ({ guise }) =>
      guise.recruitId === "one-eyed"
        ? { body: modelPath("pixel-fighters", "rioter"), show: ["fighter"], tints: {}, held: [], lostEyes: [1] }
        : guise.recruitId === "plain"
        ? { body: modelPath("bodies", "man"), show: ["body", "head"], tints: {}, held: [club] }
        : { body: modelPath("pixel-fighters", "rioter"), show: ["fighter"], tints: {}, held: [] },
  };
}

/** How long a slow machine may take to load the figures and scenery before a test looks at them. */
const LOADING_PATIENCE_MS = 60_000;

async function show(frame: StageFrame, highlights = DARK): Promise<void> {
  const space = hexesOver(frame.field.board);
  const giveUpAt = Date.now() + LOADING_PATIENCE_MS;
  while (Date.now() < giveUpAt) {
    stage.draw(frame);
    stage.drawCells(space, highlights);
    stage.render();
    if (!stage["boardIsComing"] && !stage.crowd.loading) break;
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
  stage.draw(frame);
  stage.render();
}

describe.each([["parallel rays", FLAT], ["perspective", PERSPECTIVE]])("the pixel stage with %s", (_, lens) => {
  const view: PixelView = { pixelSize: PIXEL_SIZE, lens };

  beforeEach(() => {
    stage = open(view);
  });

  it("draws the board's cells, its scenery, a flame on each open fire, and a light at the feet of each fighter still standing", async () => {
    await show(frameOf([shownFighter("a", "south", { recruitId: "plain" }), shownFighter("b", "north", { at: { x: 12, z: 10 } }), shownFighter("dead", "north", { at: { x: 8, z: 10 }, woundsLeft: 0, activity: "down" })]));
    expect(drawn("cells")).toBeGreaterThan(hexesOver(BOARD).cells.length);
    expect(scene().getMeshByName("cliff")).not.toBeNull();
    expect(drawn("flames")).toBe(1);
    expect(drawn("foot light")).toBe(2);
    expect(drawnBy["fires"].lamps).toHaveLength(2);
  });

  it("has those expected ready before they come, the picture whole meanwhile and when they do", async () => {
    const plain = shownFighter("a", "south", { recruitId: "plain" });
    const rioter = shownFighter("b", "north", { at: { x: 12, z: 10 } });
    const alone = frameOf([plain]);
    await show(alone);
    stage.expect([alone.figureOf(plain)!, alone.figureOf(rioter)!]);
    expect(stage.isExpecting).toBe(true);
    for (let frames = 0; frames < 200 && stage.isExpecting; frames += 1) {
      stage.draw(alone);
      stage.render();
      expect(stage["play"]["loaded"]).toBe(true);
      await new Promise((resolve) => setTimeout(resolve, 5));
    }
    expect(stage.isExpecting).toBe(false);
    stage.draw(frameOf([plain, rioter]));
    expect(stage["play"]["loaded"]).toBe(true);
  });

  it("shows blood where a blow wounds, flying and then lying on the ground, and none for a miss", async () => {
    const frame = frameOf([shownFighter("a", "south", { at: { x: 10, z: 6 } }), shownFighter("b", "north", { at: { x: 10, z: 8 } })]);
    await show(frame);
    stage.announce({ type: "blowLanded", attackerId: "a", defenderId: "b", wounds: 0, isCritical: false });
    stage.draw(frame);
    expect(drawn("blood drops")).toBe(0);
    stage.announce({ type: "blowLanded", attackerId: "a", defenderId: "b", wounds: 2, isCritical: false });
    engine.getDeltaTime = () => 1000 * STEP;
    stage.draw(frame);
    const spilled = drawn("blood drops");
    expect(spilled).toBeGreaterThan(0);
    for (let passed = 0; passed < 3; passed += STEP) stage.draw(frame);
    expect(drawn("blood drops")).toBe(0);
    expect(drawn("blood spots")).toBe(spilled);
    // It is in the picture, which draws only what it is told of.
    stage.render();
    expect(drawnBy.canvas["picture"]["seen"]).toEqual(expect.arrayContaining([...drawnBy["blood"].drawn]));
  });

  it("puts eyes on a pixel fighter that faces the viewer, and none on one that looks away", async () => {
    await show(frameOf([shownFighter("toward", "south", { facing: { x: 0, z: -1 } })]));
    expect(drawn("eyes")).toBe(2);
    await show(frameOf([shownFighter("away", "south", { facing: { x: 0, z: 1 } })]));
    expect(drawn("eyes")).toBe(0);
    // An eye lost for good is drawn from no side, the other one still is.
    await show(frameOf([shownFighter("toward", "south", { recruitId: "one-eyed", facing: { x: 0, z: -1 } })]));
    expect(drawn("eyes")).toBe(1);
  });

  it("puts no eyes in the air before the first board is there, though the fighter's model is", async () => {
    let boardArrives = () => {};
    const arrived = new Promise<void>((resolve) => {
      boardArrives = resolve;
    });
    stage.dispose();
    stage = open(view, (url) => (url === modelPath("props", "house") ? arrived.then(() => read(url)) : read(url)));
    const frame = frameOf([shownFighter("toward", "south", { facing: { x: 0, z: -1 } })]);
    for (let tries = 0; tries < 1000 && (tries === 0 || stage.crowd.loading); tries += 1) {
      stage.draw(frame);
      await new Promise((resolve) => setTimeout(resolve, 5));
    }
    stage.draw(frame);
    expect(stage.crowd.loading).toBe(false);
    expect(["eyes", "foot light"].map(drawn)).toEqual([0, 0]);
    boardArrives();
    await show(frame);
    expect(["eyes", "foot light"].map(drawn)).toEqual([2, 1]);
  });

  it("lights the cells it is told to, and puts them out again", async () => {
    const space = hexesOver(BOARD);
    const frame = frameOf([]);
    await show(frame);
    const lit = () => litIn("cells");
    stage.drawCells(space, DARK);
    expect(lit()).toBe(0);
    const [a, b, c, d] = space.cells as [never, never, never, never];
    stage.drawCells(space, { ...DARK, walks: [a, b], targets: [c], acting: d });
    expect(lit()).toBe(4);
    stage.drawCells(space, { ...DARK, walks: [b, { x: -50, z: -50 }] });
    expect(lit()).toBe(1);
    // The ground looked over lies under every other light.
    stage.drawCells(space, { ...DARK, walks: [b] });
    const walkAlone = lightsIn("cells");
    stage.drawCells(space, { ...DARK, open: [a, b], closed: [c], walks: [b] });
    const over = lightsIn("cells");
    expect(new Set(over).size).toBe(3);
    expect(over).toEqual(expect.arrayContaining(walkAlone));
    // What is pointed at lies over all of them, and says what a click does.
    const pointedAt = (does: "walk" | "strike") => {
      stage.drawCells(space, { ...DARK, open: [a, b], walks: [b], pointed: { at: b, does } });
      return lightsIn("cells");
    };
    expect(lit()).toBe(3);
    expect(pointedAt("walk")).toHaveLength(2);
    expect(pointedAt("walk")).not.toEqual(expect.arrayContaining(walkAlone));
    expect(pointedAt("walk")).not.toEqual(pointedAt("strike"));
  });

  it("shows the ground that guards watch, seen and heard apart, with its rim, and still under any other light", async () => {
    const space = hexesOver(BOARD);
    await show(frameOf([]));
    const watching = (watched: WatchedGround, more: Partial<BoardHighlights> = {}) => {
      stage.drawCells(space, { ...DARK, watched, ...more });
      return [litIn("cells"), new Set(lightsIn("cells")).size];
    };
    const middle = space.cells.find((cell) => space.neighbours(cell).length === 6) as Point;
    const round = space.neighbours(middle);
    // The one in the middle has no rim, each other one a rim of its own.
    expect(watching({ seen: [middle, ...round], heard: [] })).toEqual([7, 7]);
    expect(watching({ seen: [middle], heard: [] })).toEqual([1, 1]);
    const [seen] = lightsIn("cells");
    watching({ seen: [], heard: [middle] });
    const [heard] = lightsIn("cells");
    expect(heard).not.toBe(seen);
    watching({ seen: [middle], heard: [] }, { walks: [middle] });
    const [walked] = lightsIn("cells");
    expect(walked).not.toBe(seen);
    stage.drawCells(space, { ...DARK, walks: [middle] });
    expect(lightsIn("cells")).not.toContain(walked);
    expect(watching({ seen: [], heard: [] })).toEqual([0, 0]);
  });

  it("lights the cells and draws the lights and the blood of the floor of a house that is shown, and none on any other", async () => {
    const { board: fought, shown: board, at } = housed({}, TALL_HOUSE);
    const space = hexGridOf(fought);
    const [high, low] = [at(0.5, 0, 1), at(0.5, 0)];
    const frameAt = (level: number): StageFrame => ({ ...frameOf([shownFighter("a", "south", { at: high }), shownFighter("b", "north", { at: low })], board), props: TALL_HOUSE_PROPS, storeys: new StoreysInView(board, level) });
    const raised = () => [...ground["raised"]?.["data"] ?? []].filter((value, index) => index % 4 === 1 && value > 0).length;
    const lit = () => {
      stage.drawCells(space, { ...DARK, walks: [at(1.5, 0, 1)], targets: [at(1.5, 0)] });
      return [litIn("cells"), raised()];
    };
    await show(frameAt(0));
    expect(lit()).toEqual([1, 0]);
    expect(drawn("foot light")).toBe(1);
    await show(frameAt(1));
    expect(lit()[1]).toBe(1);
    stage.drawCells(space, { ...DARK, watched: { seen: [high, low], heard: [] } });
    expect(raised()).toBe(1);
    expect(drawn("foot light")).toBe(1);
    stage.announce({ type: "blowLanded", attackerId: "b", defenderId: "a", wounds: 2, isCritical: false });
    engine.getDeltaTime = () => 1000 * STEP;
    for (let passed = 0; passed < 3; passed += STEP) stage.draw(frameAt(1));
    expect(drawn("blood spots on floors")).toBeGreaterThan(0);
    expect(drawn("blood spots")).toBe(0);
    stage.draw(frameAt(0));
    expect(drawn("blood spots on floors")).toBe(0);
  });

  it("draws the board's river, and the light of the cells under it on top of it", async () => {
    const board: BoardPicture = { ...BOARD, pieces: [{ propId: RIVER.id, at: { x: 10, z: 10 }, turn: 0 }] };
    const space = hexesOver(board);
    const nearest = (at: Point) => [...space.cells].sort((a, b) => Math.hypot(a.x - at.x, a.z - at.z) - Math.hypot(b.x - at.x, b.z - at.z))[0] as Point;
    await show(frameOf([], board));
    const water = scene().getMeshByName("liquid water");
    expect(water).not.toBeNull();
    expect(drawnBy.canvas["picture"]["seen"]).toContain(water);
    stage.drawCells(drawnBy["space"] ?? space, { ...DARK, walks: [nearest({ x: 10, z: 10 }), nearest({ x: 10, z: 2 })] });
    expect([litIn("cells"), litIn("wet cells")]).toEqual([2, 1]);
    await show(frameOf([]));
    expect(scene().getMeshByName("liquid water")).toBeNull();
    expect(scene().getMeshByName("wet cells")).toBeNull();
  });

  it("finds what lies there to be taken up anywhere it is seen, over the ground behind it too, until somebody has it", async () => {
    const box = propOf("box", { width: 0.6, depth: 0.6, height: 1.2 });
    const at = { x: 10, z: 8.6 };
    const frame = frameOf([shownFighter("a", "south", { at: { x: 6, z: 6 } })]);
    const pickedAmong = async (things: FieldPicture["things"]) => {
      await show({ ...frame, props: [...PROPS, box], field: { ...frame.field, things } });
      const [middle] = stage.screenSpots([{ id: "box", at }], WIDTH, HEIGHT, "chest");
      return stage.pick(middle!.x, middle!.y, WIDTH, HEIGHT, frame.field.fighters);
    };
    expect(await pickedAmong([{ propId: "box", at }])).toEqual({ ground: at });
    const behind = await pickedAmong([]);
    expect(behind && "ground" in behind && behind.ground.z).toBeGreaterThan(at.z + 0.3);
  });

  it("finds the fighter a click lands on, or else the ground there, or nothing off the board", async () => {
    const fighter = shownFighter("a", "south", { at: { x: 10, z: 6 } });
    await show(frameOf([fighter]));
    stage.zoom(1);
    stage.draw(frameOf([fighter]));
    const [head] = stage.screenSpots([fighter], WIDTH, HEIGHT);
    expect(stage.pick(head!.x, head!.y + 40, WIDTH, HEIGHT, [fighter])).toEqual({ fighterId: "a" });
    const beside = stage.pick(head!.x + 150, head!.y + 40, WIDTH, HEIGHT, [fighter]);
    expect(beside).toHaveProperty("ground");
    stage.lookFrom({ ...stage.sight!, aim: { x: 0, z: 0 } });
    stage.draw(frameOf([fighter]));
    expect(stage.pick(5, HEIGHT - 5, WIDTH, HEIGHT, [])).toBeNull();
  });

  it("knows where all of a fighter is seen, for the light on them, and nothing of one who isn't there", async () => {
    const fighter = shownFighter("a", "south", { at: { x: 10, z: 6 } });
    await show(frameOf([fighter]));
    const [head] = stage.screenSpots([fighter], WIDTH, HEIGHT);
    const spots = stage.spotsOver("a", WIDTH, HEIGHT);
    expect(spots.length).toBeGreaterThan(2);
    for (const { x, y } of spots) expect(Math.hypot(x - head!.x, y - head!.y)).toBeLessThan(HEIGHT / 4);
    expect(stage.spotsOver("nobody", WIDTH, HEIGHT)).toEqual([]);
  });

  it("leaves the view as another look left it", async () => {
    const far = shownFighter("far", "south", { at: { x: 18, z: 19 } });
    await show(frameOf([far]));
    stage.zoom(1);
    const { sight } = stage;
    stage.dispose();
    stage = open(view);
    await show(frameOf([far], BOARD, ["far"]));
    expect(stage.sight).toEqual(sight);
  });

  it("keeps the sun and its shadows where they are while the camera turns", async () => {
    await show(frameOf([]));
    const { light } = drawnBy.canvas;
    const { yaw } = camera();
    const [sun, slant] = [light.sun.clone(), light.slant.clone()];
    stage.turn(2);
    await show(frameOf([]));
    expect(camera().yaw).not.toBeCloseTo(yaw, 1);
    expect([light.sun, light.slant]).toEqual([sun, slant]);
  });

  it("knows what each art pixel shows before it draws the shadows, as they lie on that alone", async () => {
    await show(frameOf([]));
    const picture = drawnBy.canvas["picture"];
    const order: string[] = [];
    picture["targets"]?.shadows.onBeforeRenderObservable.add(() => order.push("shadows"));
    const render = vi.spyOn(picture["renderer"], "render").mockImplementation((_pass, into) => void order.push((into as { readonly name?: string } | undefined)?.name ?? "page"));
    stage.render();
    render.mockRestore();
    expect(order.slice(0, 2)).toEqual(["pixel art", "shadows"]);
  });

  it("zooms within limits", async () => {
    // Before a board is shown there is nothing to zoom.
    stage.zoom(1);
    await show(frameOf([]));
    const density = drawnBy.canvas.perMetre;
    stage.zoom(100);
    const nearest = drawnBy.canvas.perMetre;
    expect(nearest).toBeGreaterThan(density);
    stage.zoom(1);
    expect(drawnBy.canvas.perMetre).toBe(nearest);
  });

  it("shows the view another pixel size left, keeps it on another board of the same terrain, and starts afresh on another terrain", async () => {
    await show(frameOf([]));
    stage.turn(1);
    stage.pan(3, 2);
    stage.zoom(0.3);
    stage.draw(frameOf([]));
    const [yaw, aim, density] = [camera().yaw, camera().target, drawnBy.canvas.perMetre];
    stage.dispose();
    stage = open({ ...view, pixelSize: 4 });
    await show(frameOf([]));
    expect(camera().yaw).toBe(yaw);
    expect(camera().target.x).toBeCloseTo(aim.x, 5);
    expect(drawnBy.canvas.perMetre).toBeCloseTo(density, 5);
    await show(frameOf([], shownBoard()));
    expect(camera().yaw).toBe(yaw);
    await show(frameOf([], shownBoard({ terrainId: "cave" })));
    expect(camera().yaw).not.toBe(yaw);
  });
});

describe("the pixel stage's camera among the fighters", () => {
  it("picks nobody who stands behind it, as it may with perspective", async () => {
    stage = open({ pixelSize: PIXEL_SIZE, lens: PERSPECTIVE });
    await show(frameOf([]));
    stage.zoom(100);
    stage.lookFrom({ ...stage.sight!, aim: { x: 10, z: 14 }, yaw: 0, pitch: 0 });
    const behind = shownFighter("behind", "south", { at: { x: 10.1, z: 8.5 } });
    const ahead = shownFighter("ahead", "south", { at: { x: 10, z: 14 } });
    stage.draw(frameOf([behind, ahead]));
    const picked = (at: number, fighter: FighterShown) => stage.pick(WIDTH / 2, at, WIDTH, HEIGHT, [fighter]);
    const heights = [100, 200, 300, 400, 500];
    expect(heights.some((at) => "fighterId" in (picked(at, ahead) ?? {}))).toBe(true);
    expect(heights.some((at) => "fighterId" in (picked(at, behind) ?? {}))).toBe(false);
  });
});

describe("what a pixel stage sets its boards in", () => {
  it("is all given to it: the ground, the sun, and the fires with what they light", async () => {
    const bare = { drawn: [], show: vi.fn(), follow: () => false, light: vi.fn(), dispose: vi.fn() };
    const lamp = { at: new Vector3(10, 1, 10), reach: 5, colour: "#40ff40" };
    const fires = { drawn: [], lamps: [lamp], show: vi.fn(), draw: vi.fn(), dispose: vi.fn() };
    stage = open({ pixelSize: PIXEL_SIZE, lens: PERSPECTIVE }, read, { sunFor: () => new Vector3(0, 1, 0), ground: () => bare, fires: () => fires });
    await show(frameOf([]), { ...DARK, walks: [{ x: 10, z: 10 }] });
    expect(bare.show).toHaveBeenCalledWith(BOARD, expect.any(HexSpace), PROPS);
    expect(bare.light).toHaveBeenCalledWith(expect.objectContaining({ walks: [{ x: 10, z: 10 }] }));
    expect(fires.show).toHaveBeenCalledWith(glowingPieces(BOARD, PROPS));
    expect(drawnBy.canvas.light["lamps"]).toEqual([lamp]);
    expect(drawnBy.canvas.light.sun).toEqual(new Vector3(0, 1, 0));
    expect(scene().getMeshByName("flames")).toBeNull();
  });
});
