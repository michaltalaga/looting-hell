import { Matrix, Vector3 } from "@babylonjs/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { campLooks } from "../../../src/composition/campLooks";
import { GraveWays } from "../../../src/presentation/camp/onFoot/graveWays";
import { graveAt as holeAt, heapAt } from "../../../src/presentation/camp/onFoot/inTheWay";
import { GRAVE_DEEP } from "../../../src/presentation/camp/onFoot/settingDown/byRopes";
import { FROM_ITS_MIDDLE } from "../../../src/presentation/camp/onFoot/stretcher";
import { BY_STRETCHER } from "../../../src/presentation/camp/onFoot/routes";
import { distanceTo } from "../../../src/presentation/camp/onFoot/wayRound";
import { BESIDE_GRAVE, CEMETERY, CEMETERY_GATE, layCemetery, MARKERS } from "../../../src/presentation/camp/road/cemetery";
import { FIRST_GRAVES } from "../../../src/presentation/camp/road/firstGraves";
import type { Graveyard } from "../../../src/presentation/camp/road/graveyard";
import type { Standing } from "../../../src/presentation/camp/road/ground";
import { SUNK, turnOf } from "../../../src/presentation/camp/road/thing";
import { sceneOfModels } from "../support/sceneOfModels";

/** Bare ground left between two graves, at least, in metres. */
const BARE = 0.05;
/** What of the gate one could walk into is lower than this, in metres: its roof is over it. */
const HEAD_HIGH = 1.8;
/** Earth lower than this is stepped over, and whoever walks right by the rest cuts a corner by a few centimetres, but has nothing of it this near to their middle, in metres. */
const EARTH = { high: 0.2, off: 0.2 } as const;
/** Where somebody may walk is tried at places so far apart, in metres. */
const GRID = 0.05;
/** So many dead that every place is taken. */
const fullOf = (yard: Graveyard) => Array.from({ length: 1000 }, (_, dead) => dead).find((dead) => yard.lay(dead).next === null) ?? Number.NaN;
const FULL = fullOf(CEMETERY);

/** What something covers of the ground, in metres. */
interface Covered {
  readonly left: number;
  readonly right: number;
  readonly front: number;
  readonly back: number;
}

const { library } = sceneOfModels(afterAll);
/** The points of each model, off its place on the ground. */
let shapes: Readonly<Record<string, readonly Vector3[]>>;

beforeAll(async () => {
  const { cemetery, models: { stretcher } } = campLooks().lookFor("mad-megs-mob");
  shapes = Object.fromEntries(
    await Promise.all(
      Object.entries({ ...cemetery, stretcher }).map(async ([name, url]) => {
        const { meshes } = await library.get(url);
        const points = meshes.flatMap((mesh) => {
          const corners = mesh.getVerticesData("position") ?? [];
          const world = mesh.computeWorldMatrix(true);
          return Array.from({ length: corners.length / 3 }, (_, corner) => Vector3.TransformCoordinates(Vector3.FromArray(corners, corner * 3), world));
        });
        return [name, points] as const;
      }),
    ),
  );
});

const standing = (name: string, { x, z, turn }: Standing) => {
  const matrix = Matrix.RotationY(turnOf(turn)).multiply(Matrix.Translation(x, 0, z));
  return (shapes[name] ?? []).map((point) => Vector3.TransformCoordinates(point, matrix));
};
const covered = (points: readonly Vector3[]): Covered => {
  const [across, along] = [points.map(({ x }) => x), points.map(({ z }) => z)];
  return { left: Math.min(...across), right: Math.max(...across), front: Math.min(...along), back: Math.max(...along) };
};
/** What a grave covers, whichever marker stands on it. */
const graveAt = (at: Standing) => covered(MARKERS.flatMap((marker) => standing(marker, at)));
/** What an open grave covers: the hole, and the earth out of it. */
const dugAt = (at: Standing) => covered(["pit", "heap"].flatMap((name) => standing(name, at)));
const range = (from: number, to: number) => Array.from({ length: Math.round((to - from) / GRID) + 1 }, (_, index) => from + index * GRID);
const apart = (a: Covered, b: Covered) => Math.max(a.left - b.right, b.left - a.right, a.front - b.back, b.front - a.back);

describe.each([["in the cemetery", CEMETERY], ["by the gate of Hell", FIRST_GRAVES]])("graves %s, as large as their models are", (_where, yard) => {
  it("have bare ground between them, whichever of them are open or filled in", () => {
    const graves = yard.lay(fullOf(yard)).graves.map((at) => [graveAt(at), dugAt(at)]);
    for (const [index, grave] of graves.entries()) {
      for (const other of graves.slice(0, index)) expect(Math.min(...grave.flatMap((one) => other.map((two) => apart(one, two))))).toBeGreaterThan(BARE);
    }
  });

  it("leave whoever is carried to one a way up beside it, past all that are open by then", () => {
    const { graves } = yard.lay(fullOf(yard));
    const ways = new GraveWays(yard);
    const wide = BY_STRETCHER[0]!.reach;
    for (const [to, { x, z }] of graves.entries()) {
      const { z: front } = yard.turnsIn(to);
      const lane = { left: x + BESIDE_GRAVE - wide, right: x + BESIDE_GRAVE + wide, front, back: z + FROM_ITS_MIDDLE.front };
      const open = graves.flatMap((at, index) => (index === to || ways.isOpenInTheWayTo(to, index) ? [] : [dugAt(at)]));
      // Those of the rows behind don't reach up to it.
      expect(Math.min(...open.map((dug) => apart(lane, dug))), `to ${to}`).toBeGreaterThan(0);
    }
  });
});

describe("the cemetery's graves", () => {
  it("have all the earth heaped up on their left in the way of whoever walks by, round the ends of it too", () => {
    const at = { x: 0, z: 0, turn: 0 };
    const earth = standing("heap", at).filter(({ x, y }) => x < 0 && y > EARTH.high);
    expect(earth.length).toBeGreaterThan(0);
    const places = range(-2, 2).flatMap((x) => range(-2, 2).map((z) => ({ x, z })));
    const free = places.filter((place) => [holeAt(at), heapAt(at)].every((line) => distanceTo(line, place) >= line.clear));
    expect(Math.min(...free.map((place) => Math.min(...earth.map(({ x, z }) => Math.hypot(place.x - x, place.z - z)))))).toBeGreaterThan(EARTH.off);
  });

  it("are dug as deep as a stretcher goes down into them, and as large as it is, but no larger than its bearers can stand astride of", () => {
    const [hole, stretcher] = [shapes["pit"]!, shapes["stretcher"]!].map((points) => ({ ...covered(points), low: Math.min(...points.map(({ y }) => y)) }));
    const floor = -hole!.low + SUNK;
    expect(GRAVE_DEEP).toBeLessThanOrEqual(floor);
    expect(floor - GRAVE_DEEP).toBeLessThan(0.2);
    expect(stretcher!.right).toBeLessThan(hole!.right - 0.05);
    expect(stretcher!.back).toBeLessThan(hole!.back);
    // Whoever stands there has their toes behind the edge.
    for (const far of Object.values(FROM_ITS_MIDDLE)) expect(far).toBeGreaterThan(hole!.back);
  });

  it("are inside the fence, and clear of the gate", () => {
    const gate = standing("gate", CEMETERY_GATE).filter(({ y }) => y < HEAD_HIGH);
    for (let dead = 0; dead < FULL; dead += 1) {
      const { fence, graves, next } = layCemetery(dead);
      const [sides, ends] = [fence.filter(({ turn }) => Math.abs(turn) === 90).map(({ x }) => x), fence.filter(({ turn }) => Math.abs(turn) !== 90).map(({ z }) => z)];
      const dug = next && dugAt(next);
      for (const { left, right, front, back } of [...graves.slice(-1).map(graveAt), ...(dug ? [dug] : [])]) {
        expect(left).toBeGreaterThan(Math.min(...sides) + BARE);
        expect(right).toBeLessThan(Math.max(...sides) - BARE);
        expect(front).toBeGreaterThan(Math.min(...ends) + BARE);
        expect(back).toBeLessThan(Math.max(...ends) - BARE);
        expect(gate.filter(({ x, z }) => x > left && x < right && z > front && z < back)).toHaveLength(0);
      }
    }
  });
});
