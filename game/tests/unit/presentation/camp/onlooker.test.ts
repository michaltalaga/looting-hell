import { NullEngine, Scene, Vector3 } from "@babylonjs/core";
import { afterEach, beforeEach, expect, it } from "vitest";
import { Onlooker } from "../../../../src/presentation/camp/babylon/onlooker";
import type { Standing } from "../../../../src/presentation/camp/babylon/onlooker";
import { RoadCamera } from "../../../../src/presentation/camp/babylon/roadCamera";
import { layRoad } from "../../../../src/presentation/camp/road/roadPlan";
import { Whereabouts } from "../../../../src/presentation/camp/road/whereabouts";

const ASPECT = 1.6;
const STEP = 0.1;
/** Long enough to get anywhere in the camp, and to have looked at what is done, in seconds. */
const A_WHILE = 6;
/** All of the picture. */
const ALL = { right: 0, up: 0, wide: 1, high: 1 };
/** Nearer to each other than this, two places are the same, in metres. */
const SAME = 0.05;

let engine: NullEngine;
let camera: RoadCamera;
let whereabouts: Whereabouts;
let onlooker: Onlooker;
/** How high each building stands, in metres; null until its model has loaded. */
let tops: Record<string, number | null>;
let busy: Set<string>;

const plan = layRoad([{ id: "smithy", heals: false }, { id: "shrine", heals: false }]);
const plotOf = (id: string) => plan.plots.find((plot) => plot.id === id)!;
const standing: Standing = {
  cornersOf: (id) => {
    const [{ x, z }, top] = [plotOf(id), tops[id] ?? null];
    const foot = plan.heightAt({ x, z });
    return top === null ? [] : [-1, 1].flatMap((side) => [0, top].map((up) => new Vector3(x + side * 1.5, foot + up, z + side)));
  },
  topOf: (id) => tops[id] ?? null,
  isBusy: (id) => busy.has(id),
};

const pass = (seconds: number) => {
  for (let gone = 0; gone < seconds; gone += STEP) {
    camera.update(STEP, ASPECT);
    onlooker.update(STEP);
  }
};
const eye = () => camera.camera.position.clone();
const awayFrom = (id: string) => Vector3.Distance(eye(), Vector3.Center(...(standing.cornersOf(id).slice(0, 2) as [Vector3, Vector3])));
const isAt = (place: Vector3) => Vector3.Distance(eye(), place) < SAME;
/** A building changes: it is worked on, and stands so high afterwards. */
const begin = (id: string) => {
  busy.add(id);
  onlooker.watch(id);
};
const finish = (id: string, top: number) => {
  tops[id] = top;
  busy.delete(id);
  onlooker.done(id);
};

beforeEach(() => {
  engine = new NullEngine();
  whereabouts = new Whereabouts();
  camera = new RoadCamera(new Scene(engine), plan, whereabouts);
  tops = { smithy: 3, shrine: 3 };
  busy = new Set();
  onlooker = new Onlooker(camera, standing, whereabouts, () => ALL);
  pass(1);
});

afterEach(() => {
  engine.dispose();
});

it("brings the viewer near to a building they ask for, and back to where they stood once they leave it", () => {
  const [before, far] = [eye(), awayFrom("smithy")];
  onlooker.visit("smithy");
  pass(A_WHILE);
  expect(awayFrom("smithy")).toBeLessThan(far / 2);
  expect(onlooker.visited).toBe("smithy");
  onlooker.leave();
  pass(A_WHILE);
  expect(isAt(before)).toBe(true);
  expect(onlooker.visited).toBeNull();
});

it("goes on from one building to the next, and from there to where they stood at first", () => {
  const before = eye();
  onlooker.visit("smithy");
  pass(A_WHILE);
  onlooker.visit("shrine");
  pass(A_WHILE);
  expect(awayFrom("shrine")).toBeLessThan(15);
  onlooker.leave();
  pass(A_WHILE);
  expect(isAt(before)).toBe(true);
});

it("steps back while a building visited is worked on, comes near again to what stands there then, and still knows the way back", () => {
  const before = eye();
  onlooker.visit("smithy");
  pass(A_WHILE);
  const near = awayFrom("smithy");
  begin("smithy");
  pass(A_WHILE);
  expect(awayFrom("smithy")).toBeGreaterThan(near * 1.4);
  finish("smithy", 7);
  pass(A_WHILE);
  const nearIt = awayFrom("smithy");
  expect(nearIt).toBeLessThan(15);
  expect(nearIt, "it is larger now, and still seen whole").toBeGreaterThan(near);
  onlooker.leave();
  pass(A_WHILE);
  expect(isAt(before)).toBe(true);
});

it("has whoever leaves a building meanwhile see the work done, and go back only then", () => {
  const before = eye();
  onlooker.visit("smithy");
  pass(A_WHILE);
  begin("smithy");
  pass(A_WHILE);
  const watching = eye();
  onlooker.leave();
  pass(A_WHILE);
  expect(isAt(watching)).toBe(true);
  finish("smithy", 4);
  pass(A_WHILE);
  expect(isAt(before)).toBe(true);
});

it("shows a building that is worked on from further off to whoever asks for it then", () => {
  begin("smithy");
  camera.move(-3, 2);
  pass(A_WHILE);
  onlooker.visit("smithy");
  pass(A_WHILE);
  const watching = awayFrom("smithy");
  finish("smithy", 3);
  pass(A_WHILE);
  expect(awayFrom("smithy")).toBeLessThan(watching / 1.4);
});

it("leaves whoever goes elsewhere by hand where they are, and comes back to them there after work on a building", () => {
  onlooker.visit("smithy");
  pass(A_WHILE);
  camera.move(-3, 2);
  pass(A_WHILE);
  const chosen = eye();
  expect(onlooker.visited).toBeNull();
  begin("smithy");
  pass(A_WHILE);
  expect(isAt(chosen)).toBe(false);
  finish("smithy", 4);
  pass(A_WHILE);
  expect(isAt(chosen)).toBe(true);
  onlooker.leave();
  pass(A_WHILE);
  expect(isAt(chosen)).toBe(true);
});

it("comes near as soon as a building has loaded, and to one that is changed with nothing to be seen of the work", () => {
  tops["smithy"] = null;
  const before = eye();
  onlooker.visit("smithy");
  pass(A_WHILE);
  expect(isAt(before)).toBe(true);
  tops["smithy"] = 3;
  pass(A_WHILE);
  const near = awayFrom("smithy");
  expect(near).toBeLessThan(15);
  tops["smithy"] = 7;
  pass(A_WHILE);
  expect(awayFrom("smithy")).toBeGreaterThan(near);
});

it("knows where to go back to in a camp drawn anew, as in another look", () => {
  const before = eye();
  onlooker.visit("smithy");
  pass(A_WHILE);
  camera = new RoadCamera(new Scene(engine), plan, whereabouts);
  onlooker = new Onlooker(camera, standing, whereabouts, () => ALL);
  pass(1);
  expect(awayFrom("smithy")).toBeLessThan(15);
  onlooker.leave();
  pass(A_WHILE);
  expect(isAt(before)).toBe(true);
});
