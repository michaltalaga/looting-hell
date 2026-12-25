import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { Matrix, NullEngine, Scene, VertexBuffer } from "@babylonjs/core";
import type { Mesh, TransformNode } from "@babylonjs/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { BattleFighter } from "../../../src/domain/battle/battleState";
import { COMPUTER_PAUSE } from "../../../src/application/battle/tactics/tacticalBattle";
import { doneStriking, followingThrough, swinging } from "../../../src/domain/battle/blow";
import { FighterCrowd } from "../../../src/presentation/battle/babylon/fighterCrowd";
import { ModelLibrary } from "../../../src/presentation/battle/babylon/modelLibrary";
import type { FigureOrder } from "../../../src/presentation/battle/boardLook";
import type { FighterFigure } from "../../../src/presentation/battle/fighterFigure";
import { figureOf } from "../../../src/presentation/battle/fighterFigure";
import type { ModelCollection, ModelUrl } from "../../../src/presentation/battle/modelCatalogue";
import { modelCatalogue, modelPath } from "../../../src/presentation/battle/modelCatalogue";
import { pixelFigureOf } from "../../../src/presentation/battle/pixelFigure";
import { HexSpace } from "../../../src/rules/battle/hexSpace";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { boardOf, fighterOf, USUAL_PLAYBACK } from "../support/battleFixtures";

/** Half a body's thickness, in metres: a weapon that gets this far past its target's middle comes out behind it. */
const HALF_A_BODY = 0.2;
/** How near the target's middle a blow must come to be seen to land, in metres. */
const LANDS = 0.4;
/** How near to as far as it gets a weapon must be as the blow lands, in metres. */
const ARRIVED = 0.1;
/** How far from its spot a clip's hips may take a fighter, in metres. */
const SWAY = 0.15;
const FRAME = 1 / 30;
/** The clips a fighter plays standing or walking, when it isn't falling. */
const STAYING = new Set(["idle", "walk", "attack"]);
const SPOT = { x: 10, z: 10 };
const PUBLIC = join(import.meta.dirname, "../../../public");
const PARTS = join(import.meta.dirname, "../../../src/themes/lootingHell/content/parts");

const files = {
  made: (collection: ModelCollection) => Promise.resolve(new Set(Object.keys(JSON.parse(readFileSync(join(PUBLIC, modelPath(collection, "made").replace(/\.glb$/, ".json")), "utf8")) as object))),
  read: (url: string) => Promise.resolve(new Uint8Array(readFileSync(join(PUBLIC, url)))),
};
const fitOf = (partId: string) => LOOTING_HELL.parts?.find((part) => part.id === partId)?.fit ?? null;
/** Every fighter type of the game: what is added to the content is checked too. */
const TYPES = LOOTING_HELL.warbandTypes.flatMap((band) => band.recruits.map((recruit) => ({ id: `${band.id}.${recruit.id}`, warbandTypeId: band.id, recruitId: recruit.id, look: recruit.look ?? null })));
/** Every part of the game made for a hand. */
const WEAPONS = readdirSync(PARTS).map((file) => JSON.parse(readFileSync(join(PARTS, file), "utf8")) as { id: string; place: string }).filter((part) => part.place === "hand").map((part) => part.id);
/** How far apart two fighters on neighbouring hexes stand, in metres. */
const NEXT = nextDistance(new HexSpace(boardOf()));
const LOOKS: Record<string, Draw> = {
  "pixel art": pixelFigureOf,
  "3D": ({ look }, modelUrl) => (look ? figureOf(look, modelUrl, fitOf) : null),
};

function nextDistance(space: HexSpace): number {
  const cell = space.cells.find((each) => space.neighbours(each).length === 6)!;
  const [next] = space.neighbours(cell);
  return Math.hypot(next!.x - cell.x, next!.z - cell.z);
}

let engine: NullEngine;
let scene: Scene;
let crowd: FighterCrowd;
let modelUrl: ModelUrl;

beforeAll(async () => {
  engine = new NullEngine();
  scene = new Scene(engine);
  crowd = new FighterCrowd(scene, new ModelLibrary(scene, files.read));
  modelUrl = await modelCatalogue(files);
});

afterAll(() => {
  crowd.dispose();
  scene.dispose();
  engine.dispose();
});

type Draw = (order: FigureOrder, modelUrl: ModelUrl) => FighterFigure | null;

/** A fighter type as a look draws it, with only what it holds in its hands; `weapon` in its right hand in place of its own. */
function figureFor({ recruitId, warbandTypeId, look }: (typeof TYPES)[number], draw: Draw, weapon = look?.rightHand ?? null): FighterFigure {
  const figure = draw({ fighter: fighterOf("a", "south", { recruitId }), warbandTypeId, figure: null, look: look && { ...look, rightHand: weapon }, fitOf }, modelUrl) as FighterFigure;
  return { ...figure, held: figure.held.filter((part) => part.bone.startsWith("socket_hand")) };
}

/** A moment of a strike, in seconds from its start; both in metres ahead of the fighter's spot: how far what it holds gets above the ground, and where the fighter stands. */
interface Moment {
  readonly at: number;
  readonly reached: number;
  readonly stood: number;
}

/** Plays a strike at a target this far ahead. */
async function strikeOf(figure: FighterFigure, distance: number): Promise<Moment[]> {
  const idle = fighterOf("a", "south", { at: SPOT, facing: { x: 0, z: 1 } });
  let time = 0;
  const show = (fighter: BattleFighter) => crowd.draw([fighter], () => figure, time);
  // The body loads first, then what it holds.
  for (let round = 0; round < 3; round += 1) {
    show(idle);
    await crowd.settled();
  }
  const moments: Moment[] = [];
  const target = fighterOf("t", "north", { at: { x: SPOT.x, z: SPOT.z + distance } });
  const swung = time;
  for (let fighter = swinging(idle, target, swung, USUAL_PLAYBACK.strike); fighter.blow; fighter = doneStriking(fighter, time)) {
    if (time >= fighter.blow.landsAt) fighter = followingThrough(fighter, time);
    show(fighter);
    moments.push({ at: time - swung, reached: furthestHeld() - SPOT.z, stood: crowd.poseOf("a", figure)!.position.z - SPOT.z });
    time += FRAME;
  }
  // Back on its spot, for the next strike.
  show(idle);
  return moments;
}

describe("a fall", () => {
  it("plays from its first moment to its last, and stays there", async () => {
    const figure = figureFor(TYPES[0]!, pixelFigureOf);
    await strikeOf(figure, NEXT);
    const body = crowd.bakedBodies().find(({ url }) => url === figure.body)!;
    const { start, end } = body.clips.get("death")!;
    const rows: number[] = [];
    // Not a whole number of frames from the clock's start, as in a battle.
    for (let time = 100 + FRAME / 7; rows.length < end - start + 10; time += FRAME) {
      crowd.draw([fighterOf("a", "south", { at: SPOT, activity: "down" })], () => figure, time);
      rows.push(crowd.poseOf("a", figure)!.row);
    }
    expect(rows[0]).toBe(start);
    expect(rows.at(-1)).toBe(end);
    for (const [index, row] of rows.entries()) expect(row).toBeGreaterThanOrEqual(rows[index - 1] ?? start);
  });
});

describe.each(Object.entries(LOOKS))("a wounding blow in %s", (_look, draw) => {
  // One test for each fighter type, so a slow machine needs no more time for the whole crowd.
  it.each(TYPES)("makes $id reel, for no longer than it takes till the next one acts", async (type) => {
    const { landsAfter, endsAfter } = USUAL_PLAYBACK.strike;
    const figure = figureFor(type, draw);
    await strikeOf(figure, NEXT);
    const { start, end, rate } = crowd.bakedBodies().find(({ url }) => url === figure.body)!.clips.get("hit")!;
    expect(end, type.id).toBeGreaterThan(start);
    expect((end - start) / rate, type.id).toBeLessThan(endsAfter - landsAfter + COMPUTER_PAUSE);
  });
});

/** How far north anything held is drawn above the ground. */
function furthestHeld(): number {
  let furthest = SPOT.z;
  for (const mesh of crowd.casters as Mesh[]) {
    if (!mesh.name.startsWith("held")) continue;
    const places = mesh.getVerticesData(VertexBuffer.PositionKind) ?? [];
    for (let instance = 0; instance < mesh.thinInstanceCount; instance += 1) {
      const m = mesh.computeWorldMatrix(true).multiply(Matrix.FromArray(mesh._thinInstanceDataStorage.matrixData as Float32Array, instance * 16)).m;
      for (let at = 0; at < places.length; at += 3) {
        const [x, y, z] = [places[at]!, places[at + 1]!, places[at + 2]!];
        if (x * m[1]! + y * m[5]! + z * m[9]! + m[13]! > 0) furthest = Math.max(furthest, x * m[2]! + y * m[6]! + z * m[10]! + m[14]!);
      }
    }
  }
  return furthest;
}

const furthestOf = (moments: readonly Moment[]) => Math.max(...moments.map(({ reached }) => reached));

describe.each(Object.entries(LOOKS))("a strike in %s", (_look, draw) => {
  it("lands every fighter's weapon on an enemy beside it, and never comes out behind", async () => {
    for (const type of TYPES) {
      const figure = figureFor(type, draw);
      if (figure.held.length === 0) continue;
      const furthest = furthestOf(await strikeOf(figure, NEXT));
      expect(furthest, type.id).toBeLessThan(NEXT + HALF_A_BODY);
      expect(furthest, type.id).toBeGreaterThan(NEXT - LANDS);
    }
  });

  it("gets every fighter's weapon to the enemy as the battle lands the blow, and no sooner", async () => {
    for (const type of TYPES) {
      const figure = figureFor(type, draw);
      // A gun points at its target all along.
      if (figure.held.length === 0 || (draw === pixelFigureOf && type.look?.rightHand === "arquebus")) continue;
      const moments = await strikeOf(figure, NEXT);
      const { landsAfter } = USUAL_PLAYBACK.strike;
      const landing = moments.find(({ at }) => at >= landsAfter)!;
      expect(landing.reached, type.id).toBeGreaterThan(furthestOf(moments) - ARRIVED);
      const before = moments.filter(({ at }) => at < landsAfter - 3 * FRAME);
      expect(furthestOf(before), type.id).toBeLessThan(landing.reached);
    }
  });

  it("never comes out behind with any weapon in anybody's hands", async () => {
    for (const type of TYPES) {
      for (const weapon of WEAPONS) expect(furthestOf(await strikeOf(figureFor(type, draw, weapon), NEXT)), `${type.id} with ${weapon}`).toBeLessThan(NEXT + HALF_A_BODY);
    }
  });

  it("never comes out behind with weapons far longer than any made yet", async () => {
    const [halberd] = figureFor(TYPES[0]!, draw, "halberd").held;
    for (const type of TYPES) {
      for (const times of [1.5, 2.5]) {
        const figure = { ...figureFor(type, draw), held: [{ ...halberd!, grown: { times, longest: Infinity } }] };
        expect(furthestOf(await strikeOf(figure, NEXT)), `${type.id} with ${times} times a halberd`).toBeLessThan(NEXT + HALF_A_BODY);
      }
    }
  });

  it("lands a long weapon two hexes off", async () => {
    const halberdier = TYPES.find((type) => type.look?.rightHand === "halberd")!;
    const furthest = furthestOf(await strikeOf(figureFor(halberdier, draw), 2 * NEXT));
    expect(furthest).toBeLessThan(2 * NEXT + HALF_A_BODY);
    expect(furthest).toBeGreaterThan(2 * NEXT - LANDS);
  });

  it("is stepped into with bare hands, and ends back on the spot", async () => {
    const stood = (await strikeOf({ ...figureFor(TYPES[0]!, draw), held: [] }, NEXT)).map((moment) => moment.stood);
    expect(Math.max(...stood)).toBeGreaterThan(LANDS);
    expect(Math.abs(stood.at(-1)!)).toBeLessThan(SWAY);
  });

  it("is made from the spot when the target is far off, as a shot is", async () => {
    const stood = (await strikeOf(figureFor(TYPES[0]!, draw), 5 * NEXT)).map((moment) => moment.stood);
    expect(new Set(stood)).toEqual(new Set([0]));
  });
});

describe("a shot in pixel art", () => {
  it("is made with the gun pointing at the target", async () => {
    const gunner = TYPES.find((type) => type.look?.rightHand === "arquebus")!;
    const moments = await strikeOf(figureFor(gunner, pixelFigureOf), 5 * NEXT);
    // A gun held upright reaches no further than the hand that holds it.
    for (const { reached } of moments) expect(reached).toBeGreaterThan(1);
  });
});

describe("the moves the game plays", () => {
  it("keep every body on its spot, for only the game moves a fighter", async () => {
    const library = new ModelLibrary(scene, files.read);
    for (const collection of ["pixel-fighters", "bodies"] as const) {
      for (const id of await files.made(collection)) {
        const { animationGroups, rootNodes } = (await library.get(modelPath(collection, id))).instantiateModelsToScene((name) => name);
        const hips = (rootNodes[0] as TransformNode).getChildTransformNodes(false).find((node) => node.name === "pelvis")!;
        for (const clip of animationGroups.filter((group) => STAYING.has(group.name))) {
          clip.start(false);
          clip.pause();
          for (let share = 0; share <= 1; share += 0.05) {
            clip.goToFrame(clip.from + (clip.to - clip.from) * share);
            const { x, z } = hips.computeWorldMatrix(true).getTranslation();
            expect(Math.hypot(x, z), `${id} ${clip.name}`).toBeLessThan(SWAY);
          }
          clip.stop();
        }
        for (const node of rootNodes) node.dispose();
      }
    }
  });
});
