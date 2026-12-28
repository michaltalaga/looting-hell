import type { Mesh } from "@babylonjs/core";
import { NullEngine, Scene } from "@babylonjs/core";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { FighterShown, ThingShown } from "../../../src/application/view/battle/battlePicture";
import type { FigureSet } from "../../../src/composition/figureSets";
import { FIGURE_SETS } from "../../../src/composition/figureSets";
import { distanceTo, roomWithin } from "../../../src/domain/battle/footprint";
import type { Point } from "../../../src/domain/battle/point";
import { slopeOver, STOREY } from "../../../src/domain/battle/storeys";
import { BabylonFigures } from "../../../src/presentation/battle/babylon/babylonFigures";
import { ModelLibrary } from "../../../src/presentation/battle/babylon/modelLibrary";
import { FighterCrowd } from "../../../src/presentation/battle/crowd/fighterCrowd";
import type { FighterFigure } from "../../../src/presentation/battle/fighterFigure";
import { bodyPointsOf } from "../../../src/presentation/figures/bodyPoints";
import { Matrix } from "../../../src/presentation/space/matrix";
import { shownFighter } from "../support/battleShown";
import { DRESSED_FIGHTERS } from "../support/dressedFighters";
import { housed, TALL_HOUSE } from "../support/houses";
import type { Solid } from "../support/solids";
import { shared, solidOf, surfaceOf } from "../support/solids";

const PUBLIC = join(import.meta.dirname, "../../../public");
const SPOT = { x: 10, z: 4 };
/** Longer than any fall, in seconds. */
const FALLEN = 5;
/** A thing touches the ground to within this, and is no higher as it lies there than this, in metres: a drum is the highest. */
const TOUCHES = 0.01;
const HIGH = 0.5;
/** No part of a falling thing gets further than this in a sixtieth of a second, in metres. */
const A_FRAME = 0.25;
/** A sleeve may brush what lies beside it: they aren't in each other before they share so many small cubes. */
const BRUSH = 6;
/** How far apart the middles of two hexes that touch are, and how large the strongbox is, in metres. */
const NEXT_HEX = 1.2;
const STRONGBOX = { width: 0.72, depth: 0.38 };

let engine: NullEngine;
let scene: Scene;
let crowd: FighterCrowd;

beforeAll(() => {
  engine = new NullEngine();
  scene = new Scene(engine);
  crowd = new FighterCrowd(new BabylonFigures(scene, new ModelLibrary(scene, (url) => Promise.resolve(new Uint8Array(readFileSync(join(PUBLIC, url)))))));
});

afterAll(() => {
  crowd.dispose();
  scene.dispose();
  engine.dispose();
});

const standing = (id: string): FighterShown => shownFighter(id, "south", { at: SPOT, facing: { x: 0, z: 1.2 } });
const down = (id: string): FighterShown => ({ ...standing(id), activity: "down" });

/** Points all over each thing that the crowd draws in or beside anybody's hands. */
function thingsDrawn(): readonly (readonly number[])[] {
  const drawn = scene.meshes.filter((mesh): mesh is Mesh => mesh.name.startsWith("held") && mesh.isVisible && mesh.getTotalVertices() > 0);
  return drawn.flatMap((mesh) => Array.from({ length: (mesh as Mesh).thinInstanceCount }, (_, index) => surfaceOf([mesh], () => [Matrix.FromArray((mesh as Mesh)._thinInstanceDataStorage.matrixData as Float32Array, index * 16).multiply(mesh.computeWorldMatrix(true))])));
}

/** How low and how high up something reaches. */
const extentOf = (points: readonly number[]): readonly [low: number, high: number] => points.filter((_, index) => index % 3 === 1).reduce<readonly [number, number]>(([low, high], height) => [Math.min(low, height), Math.max(high, height)], [Infinity, -Infinity]);

const spotsOf = (points: readonly number[]): readonly Required<Point>[] => Array.from({ length: points.length / 3 }, (_, index) => ({ x: points[index * 3]!, y: points[index * 3 + 1]!, z: points[index * 3 + 2]! }));

/** The body of one who has fallen, as it is drawn. */
function bodyOf(id: string, figure: FighterFigure): Solid {
  const { body, row, placement } = crowd.poseOf(id, figure)!;
  return solidOf(bodyPointsOf(body, figure.show).as(body.rows.read(row)), placement);
}

/** All the crowd draws in or beside anybody's hands when these are there. */
function thingsWith(fighters: readonly FighterShown[], figure: FighterFigure, time: number): readonly string[] {
  crowd.draw(fighters, () => figure, time, { fallen: fighters.filter(({ activity }) => activity === "down") });
  return thingsDrawn().map((thing) => thing.map((at) => at.toFixed(3)).join());
}

async function ready(figure: FighterFigure): Promise<void> {
  crowd.draw([], () => null, 0);
  for (let round = 0; round < 3; round += 1) {
    crowd.draw([standing("f1"), standing("f2")], () => figure, 0);
    await crowd.settled();
  }
}

describe.each(Object.keys(FIGURE_SETS) as FigureSet[])("what somebody held who falls in a battle, in the look %s", (look) => {
  const armed = DRESSED_FIGHTERS.filter((kind) => (FIGURE_SETS[look](kind)?.held.length ?? 0) > 0);

  it.each(armed)("lies flat on the ground beside them, whichever way they fell: %s", async (kind) => {
    const figure = FIGURE_SETS[look](kind)!;
    await ready(figure);
    // The second falls on the same spot, and so another way: over what the first held, if need be, but nothing it held falls on anybody.
    const lie: FighterShown[] = [];
    const left = new Set<string>();
    for (const id of ["f1", "f2"]) {
      const falls = (lie.length + 1) * 2 * FALLEN;
      crowd.draw([...lie, standing(id)], () => figure, falls, { fallen: lie });
      lie.push(down(id));
      for (const time of [falls, falls + FALLEN]) crowd.draw(lie, () => figure, time, { fallen: lie });
      const things = thingsDrawn().filter((thing) => !left.has(thing.join()));
      expect(things.length).toBeGreaterThan(0);
      const bodies = lie.map((other) => bodyOf(other.id, figure));
      for (const thing of things) {
        left.add(thing.join());
        const [low, high] = extentOf(thing);
        expect(low).toBeGreaterThan(-TOUCHES);
        expect(high).toBeLessThan(HIGH);
        for (const body of bodies) expect(shared(solidOf(thing), body)).toBeLessThan(BRUSH);
      }
    }
  });
});

describe("somebody who has fallen in a battle", () => {
  const figure = FIGURE_SETS.smooth("mob-archer")!;
  const { shown: board, at } = housed({}, TALL_HOUSE);

  /** Points all over what they held, where it came to lie. */
  function thingsLeftAt(spot: Point): readonly (readonly number[])[] {
    crowd.draw([], () => null, 0);
    const fallen = [{ ...down("f1"), at: spot }];
    for (const time of [1, 1 + FALLEN]) crowd.draw(fallen, () => figure, time, { fallen, board, shows: () => true });
    return thingsDrawn();
  }

  it.each([["the upper floor", 1], ["the ground floor", 0], ["the cellar", -1]])("leaves what they held on the floor they fell on, inside its walls: %s", async (_, level) => {
    await ready(figure);
    const floor = board.floors.find((one) => (one.at.y ?? 0) === level * STOREY)!;
    // In the middle, and in the corner where there are no stairs.
    for (const spot of [at(0.5, 0, level), at(2.5, level === 1 ? -2 : 2, level)]) {
      const things = thingsLeftAt(spot);
      expect(things.length).toBeGreaterThan(0);
      for (const thing of things) {
        const [low, high] = extentOf(thing);
        expect(low - level * STOREY).toBeGreaterThan(-TOUCHES);
        expect(high - level * STOREY).toBeLessThan(HIGH);
        expect(Math.min(...spotsOf(thing).map((point) => roomWithin(floor, point)))).toBeGreaterThan(0);
      }
    }
  });

  it("leaves what they held outside a house when they fall by its wall", async () => {
    await ready(figure);
    const { obstacles } = board;
    const walls = obstacles.flatMap(({ footing }) => (footing && (footing.at.y ?? 0) === 0 ? [footing] : []));
    for (const spot of [at(0, 3), at(1.5, 3), at(-1, -3)]) {
      for (const thing of thingsLeftAt(spot)) expect(Math.min(...spotsOf(thing).flatMap((point) => [...walls, board.floors[0]!].map((ground) => distanceTo(ground, point))))).toBeGreaterThan(0);
    }
  });

  it.each([0, 60, 120, 180, 240, 300])("leaves what they held beside what the band has come for, which lies in the next hex, never in it: %i degrees round", async (turn) => {
    await ready(figure);
    const way = (turn * Math.PI) / 180;
    const prize: ThingShown = { propId: "iron-strongbox", at: { x: SPOT.x + NEXT_HEX * Math.sin(way), z: SPOT.z + NEXT_HEX * Math.cos(way) } };
    crowd.draw([], () => null, 0);
    for (const time of [1, 1 + FALLEN]) crowd.draw([down("f1")], () => figure, time, { fallen: [down("f1")], things: [prize] });
    const box = { at: prize.at, ...STRONGBOX, turn: 0 };
    const things = thingsDrawn();
    expect(things.length).toBeGreaterThan(0);
    for (const thing of things) expect(Math.min(...spotsOf(thing).map((point) => distanceTo(box, point)))).toBeGreaterThan(0);
  });

  it("leaves what they held on the stairs they fell on, along their slope", async () => {
    await ready(figure);
    const [flight] = board.stairs;
    for (const thing of thingsLeftAt({ ...at(0, 2), y: STOREY / 2 })) {
      const over = spotsOf(thing).map((point) => point.y - slopeOver(flight!, point));
      expect(Math.min(...over)).toBeGreaterThan(-TOUCHES);
      expect(Math.max(...over)).toBeLessThan(HIGH);
    }
  });

  it("has what they held in their hands again once the battle goes back to before they fell", async () => {
    await ready(figure);
    const before = thingsWith([standing("f1")], figure, 0);
    thingsWith([down("f1")], figure, 1);
    const left = thingsWith([down("f1")], figure, 1 + FALLEN);
    const again = Array.from({ length: 40 }, (_, frame) => thingsWith([standing("f1")], figure, 2 + FALLEN + frame / 10));
    expect(left).not.toEqual(before);
    expect(again.every((things) => things.every((thing) => !left.includes(thing)))).toBe(true);
  });

  it("goes on holding it at first, and it doesn't jump on its way to the ground", async () => {
    await ready(figure);
    thingsWith([standing("f1")], figure, 0);
    const places = Array.from({ length: 1 + FALLEN * 60 }, (_, frame) => {
      crowd.draw([down("f1")], () => figure, 1 + frame / 60, { fallen: [down("f1")] });
      return thingsDrawn().map((thing) => thing.slice(0, 3));
    });
    for (const [frame, things] of places.entries()) {
      for (const [index, [x, y, z]] of (frame > 0 ? things : []).entries()) {
        const [lastX, lastY, lastZ] = places[frame - 1]![index]!;
        expect(Math.hypot(x! - lastX!, y! - lastY!, z! - lastZ!), `frame ${frame}`).toBeLessThan(A_FRAME);
      }
    }
  });
});
