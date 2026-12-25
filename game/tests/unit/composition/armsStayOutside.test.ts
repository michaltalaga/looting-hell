import { readFileSync } from "node:fs";
import { join } from "node:path";
import { NullEngine, Scene, Vector3 } from "@babylonjs/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { TRIAL_FIGURES } from "../../../src/composition/trialFigures";
import { bakeBody } from "../../../src/presentation/battle/babylon/bakedBody";
import { ModelLibrary } from "../../../src/presentation/battle/babylon/modelLibrary";
import { STANDING, STANDING_RATES } from "../../../src/presentation/battle/babylon/standing";
import { DRESSED_MODELS } from "../../../src/themes/trialBattle/dressedModels";
import { skinOf } from "../support/bakedSkin";
import type { SkinPoint } from "../support/bakedSkin";
import { atOnce } from "../support/atOnce";

const PUBLIC = join(import.meta.dirname, "../../../public");
/** The moves in which a body stands more or less upright, so that what is inside it can be told by how far out it is at that height. */
const UPRIGHT = [...STANDING, "walk", "run", "attack", "hit"];
/** Every so many rows are looked at. */
const EVERY = 6;
/** The most of a forearm and hand that may be in the body, where it presses into cloth, and how deep in counts, in metres. */
const PRESSED = 0.12;
const DEEP = 0.01;
/** The body is told by its furthest skin in each cell round it: bands this high, in metres, in this many sectors. */
const BAND = 0.03;
const SECTORS = 36;

const NOT_BODY = /^(upperarm|lowerarm|hand|thumb|index|middle|ring|pinky|socket_hand|head|neck)(_|$)/;
const FOREARMS = ["r", "l"].map((side) => new RegExp(`^(lowerarm|hand|thumb|index|middle|ring|pinky)_(.*_)?${side}$`));

let engine: NullEngine;
let scene: Scene;
let library: ModelLibrary;

beforeAll(() => {
  engine = new NullEngine();
  scene = new Scene(engine);
  library = new ModelLibrary(scene, (url) => Promise.resolve(new Uint8Array(readFileSync(join(PUBLIC, url)))));
});

afterAll(() => {
  scene.dispose();
  engine.dispose();
});

const movedBy = ({ shares }: SkinPoint, bones: RegExp) => [...shares].reduce((sum, [bone, share]) => (bones.test(bone) ? sum + share : sum), 0);

/** Which of some points are inside a body, by the furthest skin of it on the same side at the same height. */
function insideOf(body: readonly Vector3[]): (point: Vector3) => boolean {
  const bands = new Map([...Map.groupBy(body, ({ y }) => Math.floor(y / BAND))].map(([band, points]) => {
    const [xs, zs] = [points.map(({ x }) => x), points.map(({ z }) => z)];
    const middle = { x: (Math.min(...xs) + Math.max(...xs)) / 2, z: (Math.min(...zs) + Math.max(...zs)) / 2 };
    const furthest = new Map<number, number>();
    for (const point of points) furthest.set(sectorOf(point, middle), Math.max(furthest.get(sectorOf(point, middle)) ?? 0, Math.hypot(point.x - middle.x, point.z - middle.z)));
    return [band, { middle, furthest }];
  }));
  return (point) => {
    const band = bands.get(Math.floor(point.y / BAND));
    return band !== undefined && (band.furthest.get(sectorOf(point, band.middle)) ?? 0) - Math.hypot(point.x - band.middle.x, point.z - band.middle.z) > DEEP;
  };
}

function sectorOf({ x, z }: Vector3, middle: { readonly x: number; readonly z: number }): number {
  return Math.floor((Math.atan2(x - middle.x, z - middle.z) / (2 * Math.PI) + 0.5) * SECTORS) % SECTORS;
}

const { smooth, pixel } = TRIAL_FIGURES;
describe.each(Object.entries({ smooth, pixel }))("arms, as the %s figures move them", (_look, figures) => {
  // The brute is as stout as they come, and wears a wide apron over it.
  it.each(Object.keys(DRESSED_MODELS.smooth))("%s keeps both out of the body and its clothes", async (kind) => {
    const figure = figures(kind)!;
    const body = atOnce(bakeBody(figure.body, await library.get(figure.body), scene, new Set(UPRIGHT), { rates: STANDING_RATES }));
    const skin = skinOf(body, figure.show);
    const trunk = skin.filter((point) => movedBy(point, NOT_BODY) < 0.35);
    const arms = FOREARMS.map((bones) => skin.filter((point) => movedBy(point, bones) > 0.7));
    for (const [clip, { start, end }] of body.clips) {
      for (let row = start; row <= end; row += EVERY) {
        const isInside = insideOf(trunk.map(({ at }) => at(row)));
        for (const arm of arms) expect(arm.filter(({ at }) => isInside(at(row))).length / arm.length, `${clip}, row ${row - start}`).toBeLessThan(PRESSED);
      }
    }
  });
});
