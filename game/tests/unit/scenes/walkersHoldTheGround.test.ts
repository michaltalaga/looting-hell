import { readFileSync } from "node:fs";
import { join } from "node:path";
import { NullEngine, Scene } from "@babylonjs/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { campLooks } from "../../../src/composition/campLooks";
import type { BakedBody } from "../../../src/presentation/battle/babylon/bakedBody";
import { bakeBody } from "../../../src/presentation/battle/babylon/bakedBody";
import { FOOTINGS_A_SECOND, walksAlong } from "../../../src/presentation/battle/babylon/footwork";
import type { Footing } from "../../../src/presentation/battle/babylon/footwork";
import { ModelLibrary } from "../../../src/presentation/battle/babylon/modelLibrary";
import { ownGait } from "../../../src/presentation/camp/onFoot/ownWalk";
import { feetOf, strideIn } from "../../../src/presentation/battle/babylon/stride";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { atOnce } from "../support/atOnce";

const PUBLIC = join(import.meta.dirname, "../../../public");
const FROM = { x: 0, z: 0, heading: 0 };
/** Ways somebody takes: straight ahead, aside, back past where they stood, a step, round a corner to look back, past a corner right beside where they are bound, and off a road they came down first. */
const WAYS: readonly { readonly way: readonly { readonly x: number; readonly z: number }[]; readonly heading: number; readonly past?: readonly { readonly x: number; readonly z: number }[] }[] = [
  { way: [{ x: 0, z: 3 }], heading: 0 },
  { way: [{ x: 2, z: 1.5 }], heading: -1 },
  { way: [{ x: 0.6, z: -2.4 }], heading: Math.PI },
  { way: [{ x: 0.3, z: 0.5 }], heading: 0 },
  { way: [{ x: 1, z: 1 }, { x: 0, z: 2.4 }], heading: 3 },
  { way: [{ x: 0, z: 3 }, { x: -0.3, z: 3.9 }, { x: -0.16, z: 3.87 }], heading: 4.2 },
  { past: [{ x: 0, z: 2 }, { x: 0.4, z: 4 }], way: [{ x: 2.5, z: 5 }, { x: 3.1, z: 3.6 }], heading: 1 },
];
/** A few steps any way, facing any way at both ends: what somebody takes beside a chest or in a crowd, where one step too far ends in somebody else. */
const FEW_STEPS = [0.9, 1.2].flatMap((far) => [0, 135, 180, 270].flatMap((towards) => [0, 90, 180].map((faces) => fewSteps(far, towards, faces))));
const ROUNDS = 1.1;
/** A way with bends too sharp and near to one another for whoever walks as briskly as those who go to Hell: they can't come right by each. */
const BRISK = 1.6;
const SHARP_BENDS = { from: { x: 0, z: 0, heading: -3 }, way: [{ x: 1.81, z: -1.15 }, { x: 1.36, z: -2.2 }, { x: -0.59, z: -4.15 }], heading: 3.29 };
/** There is more than one way to step along a way: so many of them are looked at. */
const TRIED = 3;
/** How near to where somebody was bound they end, in metres, and to the way they are to face, in radians. */
const ENDS = { near: 0.13, faces: 0.13 };
/** The body never darts: it gets no faster than this share of the pace it walks at, though it swings round the foot it stands on as it turns. */
const FASTEST = 1.7;
/** On a straight way its pace is even: over any such time, in seconds, between these shares of the one in the middle, so it never stops for a moment from one step to the next. */
const EVEN = { over: 0.1, slowest: 0.85, fastest: 1.15 } as const;
/** Somebody has set off, or isn't stopping yet, this far from either end, in metres. */
const IN_STRIDE = 0.9;
/** How far the foot somebody stands on may move from one moment to the next, in metres: none, but for the moment one takes over from the other. */
const SLIDES = 0.005;
/** The ball of a foot is no higher than this while it holds the ground, in metres: its heel lands first. */
const ON_THE_GROUND = 0.1;

/** That many metres one way and then facing another, both in degrees from where somebody faces as they set off. */
function fewSteps(far: number, towards: number, faces: number) {
  const [way, heading] = [towards, faces].map((degrees) => (degrees * Math.PI) / 180) as [number, number];
  return { way: [{ x: Math.sin(way) * far, z: Math.cos(way) * far }], heading };
}

function firstOf<T>(many: number, all: Iterable<T | null>): readonly T[] {
  const first: T[] = [];
  for (const one of all) {
    if (one === null) continue;
    first.push(one);
    if (first.length === many) break;
  }
  return first;
}

const figures = LOOTING_HELL.warbandTypes.flatMap((warband) => warband.recruits.map(({ id }) => ({ id, body: campLooks().lookFor(warband.id).figureOf({ recruitId: id })!.body })));

let engine: NullEngine;
let scene: Scene;
let models: ModelLibrary;

beforeAll(() => {
  engine = new NullEngine();
  scene = new Scene(engine);
  models = new ModelLibrary(scene, (url) => Promise.resolve(new Uint8Array(readFileSync(join(PUBLIC, url)))));
});
afterAll(() => {
  scene.dispose();
  engine.dispose();
});

/** Where both feet are on the ground at a moment of a walk. */
function feetAt(body: BakedBody, { x, z, heading, round, share }: Footing) {
  const { start } = body.clips.get("idle")!;
  const walk = body.clips.get("walk")!;
  const row = walk.start + round * (walk.end - walk.start);
  const whole = Math.floor(row);
  return feetOf(body.joints, walk).map((foot) => {
    const [across, up, ahead] = [0, 1, 2].map((axis) => {
      const steps = foot[whole * 3 + axis]! + (foot[(whole + 1) * 3 + axis]! - foot[whole * 3 + axis]!) * (row - whole);
      return foot[start * 3 + axis]! * (1 - share) + steps * share;
    }) as [number, number, number];
    return { x: x + across * Math.cos(heading) + ahead * Math.sin(heading), y: up, z: z - across * Math.sin(heading) + ahead * Math.cos(heading) };
  });
}

/** At each moment of a walk, how far the foot that holds the ground best moves on it: a foot swinging through the air holds nothing. */
function slides(body: BakedBody, footings: readonly Footing[]): readonly number[] {
  const feet = footings.map((footing) => feetAt(body, footing));
  return feet.slice(1).map((now, before) => Math.min(...now.map(({ x, y, z }, foot) => (y > ON_THE_GROUND ? Infinity : Math.hypot(x - feet[before]![foot]!.x, z - feet[before]![foot]!.z)))));
}

/** A figure's legs, and the pace it walks at in metres a second. */
async function walker(url: string) {
  const body = atOnce(bakeBody(url, await models.get(url), scene, new Set(["idle", "walk"]), { spare: 0 }));
  const walk = body.clips.get("walk")!;
  return { body, legs: { standing: { body, row: body.clips.get("idle")!.start }, walking: { body, rows: walk } }, walks: strideIn(body.joints, walk)! * ROUNDS };
}

const paces = (footings: readonly Footing[]) => footings.slice(1).map(({ x, z }, index) => Math.hypot(x - footings[index]!.x, z - footings[index]!.z) * FOOTINGS_A_SECOND);

describe("whoever walks up to somebody or to the chest after a battle", () => {
  it.each(figures)("never slides on the foot that carries them, and ends where they are bound: $id", async ({ id, body: url }) => {
    const { body, legs, walks } = await walker(url);
    const everyWalk = [...WAYS.map((each) => ({ ...each, many: TRIED })), ...FEW_STEPS.map((each) => ({ ...each, past: [], many: 1 }))].flatMap(({ many, way, heading, past = [] }) => firstOf(many, walksAlong(legs, FROM, way, { ...ownGait(id, ROUNDS), heading, past })).map((footings) => ({ footings, way, heading })));
    for (const { footings, way, heading } of everyWalk) {
      const last = footings.at(-1)!;
      const goal = way.at(-1)!;
      expect(Math.max(...slides(body, footings))).toBeLessThan(SLIDES);
      expect(Math.hypot(last.x - goal.x, last.z - goal.z)).toBeLessThan(ENDS.near);
      expect(Math.abs(Math.atan2(Math.sin(last.heading - heading), Math.cos(last.heading - heading)))).toBeLessThan(ENDS.faces);
      expect(last.share).toBe(0);
      expect(Math.max(...paces(footings))).toBeLessThan(walks * FASTEST);
    }
  });

  it.each(figures)("gets where they are bound round sharp bends, however briskly they walk: $id", async ({ id, body: url }) => {
    const { from, way, heading } = SHARP_BENDS;
    const [footings] = firstOf(1, walksAlong((await walker(url)).legs, from, way, { ...ownGait(id, BRISK), heading }));
    const [last, goal] = [footings!.at(-1)!, way.at(-1)!];
    expect(Math.hypot(last.x - goal.x, last.z - goal.z)).toBeLessThan(ENDS.near);
  });

  it.each(figures)("keeps an even pace from step to step: $id", async ({ id, body: url }) => {
    const { legs } = await walker(url);
    const [footings] = firstOf(1, walksAlong(legs, FROM, [{ x: 0, z: 5 }], ownGait(id, ROUNDS))) as [readonly Footing[]];
    const moments = EVEN.over * FOOTINGS_A_SECOND;
    const inStride = footings
      .slice(moments)
      .map((now, before) => ({ now, before: footings[before]! }))
      .filter(({ now, before }) => before.z > IN_STRIDE && now.z < 5 - IN_STRIDE)
      .map(({ now, before }) => now.z - before.z)
      .toSorted((one, other) => one - other);
    const middle = inStride[Math.floor(inStride.length / 2)]!;
    expect(inStride[0]! / middle).toBeGreaterThan(EVEN.slowest);
    expect(inStride.at(-1)! / middle).toBeLessThan(EVEN.fastest);
  });
});
