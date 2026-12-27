import { readFileSync } from "node:fs";
import { join } from "node:path";
import { NullEngine, Scene, Vector3 } from "@babylonjs/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { campLooks } from "../../../src/composition/campLooks";
import { TRIAL_FIGURES } from "../../../src/composition/trialFigures";
import { bakeBody } from "../../../src/presentation/battle/babylon/bakedBody";
import type { BakedBody } from "../../../src/presentation/battle/babylon/bakedBody";
import { FALLS } from "../../../src/presentation/battle/babylon/falls";
import { ModelLibrary } from "../../../src/presentation/battle/babylon/modelLibrary";
import { injuryMeshes } from "../../../src/presentation/battle/injuredFigure";
import { LIES } from "../../../src/presentation/camp/onFoot/carrying";
import { POSES } from "../../../src/presentation/camp/road/poses";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { TRIAL_BANDS } from "../../../src/themes/trialBattle/trialBands";
import { facesOf } from "../support/bakedSkin";
import { atOnce } from "../support/atOnce";
import { DRESSED_FIGHTERS } from "../support/dressedFighters";
import { pointsOn, surfaceOf } from "../support/solids";

const PUBLIC = join(import.meta.dirname, "../../../public");
/** The share of a body's skin and clothes that may be in the ground, such as heels, horns and the back of a robe they lie on, and how deep the rest may be, in metres. */
const LOOSE = 0.2;
const DEEP = 0.04;
/** Somebody's back is looked at in so many slices, from their hips to their shoulders, so far to either side, and their head from its joint up, without their arms: in each the lowest of it, but for so large a share, is no further off what they lie on, in metres. */
const SLICES = 4;
/** The shoulders are so far up from the hips to the neck. */
const SHOULDERS = 0.8;
const ASIDE = 0.15;
const HEAD = 0.15;
const ARMS = /arm|hand|clavicle|index|middle|ring|pinky|thumb/;
const LOWEST = 0.05;
const TOUCHES = 0.1;
/** What is lain on is looked at in patches so wide, so far to every side of its middle, and is about as high as whoever lies there, in metres. */
const PATCH = 0.1;
const MIDDLE = 0.3;
const NEAR = 0.03;
/** How high the middle of a body that lies may be, in metres: any higher and it hangs in the air. */
const HIGH = 0.45;
/** Comes out of the ground, so it lies half in it. */
const FROM_THE_GROUND = new Set(["worm"]);
/** Everyone a battle fields in these looks: the trial's fighters, and those that only missions field. */
const KINDS = [...new Set([...TRIAL_BANDS.flatMap((band) => band.recruits.map((recruit) => recruit.id)), ...DRESSED_FIGHTERS])].filter((kind) => !FROM_THE_GROUND.has(kind));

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

/**
 * How high a body lies as it is drawn in this row, in metres: gives the height that so large a share of its skin and clothes is under.
 * It goes by how large the faces are, not by how many there are: a torn hem alone may have half of a body's corners.
 */
function heightOver(body: BakedBody, show: readonly string[], row: number): (share: number) => number {
  const faces = facesOf(body, show).map((corners) => {
    const [one, two, three] = corners.map(({ at }) => at(row)) as [Vector3, Vector3, Vector3];
    return { height: (one.y + two.y + three.y) / 3, area: Vector3.Cross(two.subtract(one), three.subtract(one)).length() / 2 };
  }).toSorted((one, other) => one.height - other.height);
  const whole = faces.reduce((sum, { area }) => sum + area, 0);
  return (share) => {
    let left = whole * share;
    return faces.find(({ area }) => (left -= area) <= 0)!.height;
  };
}

function expectToLie(body: BakedBody, show: readonly string[], row: number): void {
  const over = heightOver(body, show, row);
  expect(over(LOOSE)).toBeGreaterThan(-DEEP);
  expect(over(0.5)).toBeGreaterThan(0);
  expect(over(0.5)).toBeLessThan(HIGH);
}

/** Where one of a body's joints is in a row of its clips. */
function jointAt({ skeleton, joints }: BakedBody, name: string, row: number): Vector3 {
  return Vector3.FromArray(joints[skeleton.bones.filter((bone) => bone.getTransformNode()).findIndex((bone) => bone.name === name)]!, row * 3);
}

/** How far each slice of somebody's back, and their head, is off the ground, in metres. */
function gapsUnder(body: BakedBody, show: readonly string[], row: number): { readonly back: readonly number[]; readonly head: number } {
  const [hips, neck, head] = ["pelvis", "neck_01", "head"].map((joint) => jointAt(body, joint, row)) as [Vector3, Vector3, Vector3];
  const nearEnough = facesOf(body, show).filter((corners) => corners.every(({ shares }) => ![...shares].some(([bone, share]) => share > 0.5 && ARMS.test(bone)))).map((corners) => corners.map(({ at }) => at(row)) as [Vector3, Vector3, Vector3]);
  const points = nearEnough.flatMap((corners) => triples(pointsOn(...corners))).filter(([x]) => Math.abs(x - hips.x) < ASIDE);
  const under = (places: readonly Triple[]) => places.map(([, y]) => y).toSorted((one, other) => one - other)[Math.floor(places.length * LOWEST)]!;
  const between = (from: number, to: number) => points.filter(([, , z]) => (z - from) * (z - to) < 0);
  const long = (neck.z - hips.z) * SHOULDERS;
  const back = Array.from({ length: SLICES }, (_, slice) => under(between(hips.z + (long * slice) / SLICES, hips.z + (long * (slice + 1)) / SLICES)));
  return { back, head: under(between(head.z, head.z + Math.sign(long) * HEAD)) };
}

type Triple = readonly [number, number, number];
const triples = (numbers: readonly number[]) => Array.from({ length: numbers.length / 3 }, (_, index) => numbers.slice(index * 3, index * 3 + 3) as unknown as Triple);

describe.each(Object.entries(TRIAL_FIGURES))("lying, as the %s figures do", (_look, figures) => {
  const bodies = new Map(KINDS.map((kind) => [figures(kind)?.body, kind]));

  it.each([...bodies.values()])("%s falls on the ground, not into it, whichever way it falls", async (kind) => {
    const figure = figures(kind)!;
    const body = atOnce(bakeBody(figure.body, await library.get(figure.body), scene, new Set(FALLS), { leftOut: injuryMeshes(figure) }));
    expect(body.clips.size).toBeGreaterThan(0);
    for (const { end } of body.clips.values()) expectToLie(body, figure.show, end);
  });

  const camps = campLooks(figures);
  const band = LOOTING_HELL.warbandTypes.flatMap(({ id, recruits }) => recruits.map((recruit) => [recruit.id, camps.lookFor(id).figureOf({ recruitId: recruit.id })!] as const));
  it.each(band)("%s lies in a sickbed and before the gate of Hell on what is there, not in it", async (_name, figure) => {
    const [container, lent] = [await library.get(figure.body), await library.get(figure.campClips!)];
    const body = atOnce(bakeBody(figure.body, container, scene, new Set(["lie", "get-up"]), { lent: { groups: lent.animationGroups, after: "idle" }, leftOut: injuryMeshes(figure) }));
    for (const clip of ["lie", "get-up"]) expectToLie(body, figure.show, body.clips.get(clip)!.start);
  });

  it.each(band)("%s has all of their back on a bed or a stretcher, wounded or dead", async (_name, figure) => {
    const [container, lent] = [await library.get(figure.body), await library.get(figure.campClips!)];
    const body = atOnce(bakeBody(figure.body, container, scene, new Set(["lie", "cling", "go-limp"]), { lent: { groups: lent.animationGroups, after: "idle" }, leftOut: injuryMeshes(figure) }));
    for (const [clip, row] of [["lie", "start"], ["cling", "start"], ["go-limp", "end"]] as const) {
      const { back, head } = gapsUnder(body, figure.show, body.clips.get(clip)![row]);
      expect(Math.max(...back), `the back as they ${clip}`).toBeLessThan(TOUCHES);
      // Whoever is wounded holds their head up while they are carried.
      if (clip !== "cling") expect(head, `the head as they ${clip}`).toBeLessThan(TOUCHES);
    }
  });
});

it.each([["bed", POSES.lie.raised], ["stretcher", LIES.high]] as const)("whoever lies on a %s is as high as it is", async (thing, raised) => {
  const made = (await library.get(campLooks().lookFor("mad-megs-mob").models[thing])).instantiateModelsToScene(undefined, false);
  for (const root of made.rootNodes) root.computeWorldMatrix(true);
  const points = surfaceOf(made.rootNodes.flatMap((root) => root.getChildMeshes(false)));
  const under = triples(points).filter(([x, , z]) => Math.hypot(x, z) < MIDDLE);
  const highest = [...Map.groupBy(under, ([x, , z]) => `${Math.round(x / PATCH)} ${Math.round(z / PATCH)}`).values()].map((patch) => Math.max(...patch.map(([, y]) => y))).toSorted((one, other) => one - other);
  const gap = raised - highest[Math.floor(highest.length / 2)]!;
  expect(Math.abs(gap)).toBeLessThan(NEAR);
});
