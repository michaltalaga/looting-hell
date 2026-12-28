import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Matrix, NullEngine, Scene, Vector3 } from "@babylonjs/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { campLooks } from "../../../src/composition/campLooks";
import type { BakedBody } from "../../../src/presentation/battle/babylon/bakedBody";
import { bakeBody } from "../../../src/presentation/battle/babylon/bakedBody";
import { bodyPointsOf } from "../../../src/presentation/battle/babylon/bodyPoints";
import { burdenOn } from "../../../src/presentation/battle/babylon/onBody/burden";
import type { HeldModel } from "../../../src/presentation/battle/babylon/heldModel";
import { heldModelOf } from "../../../src/presentation/battle/babylon/heldModel";
import { ModelLibrary } from "../../../src/presentation/battle/babylon/modelLibrary";
import { standingIn } from "../../../src/presentation/battle/babylon/onBody/standing";
import { SOCKET_BACK } from "../../../src/presentation/battle/fighterFigure";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { atOnce } from "../support/atOnce";

const PUBLIC = join(import.meta.dirname, "../../../public");
const PRIZES = ["iron-strongbox", "gilded-reliquary"];
/** Everybody whom a player may send. */
const FIGHTERS = LOOTING_HELL.warbandTypes.flatMap(({ id, recruits }) => recruits.map((recruit) => [id, recruit.id] as const));
const ARMS = /arm|hand|thumb|index|middle|ring|pinky/u;
/** What is borne may press this deep into what its bearer wears, and hang no farther off it, in metres. */
const CLOSE = 0.03;
/** It keeps clear of the seat and legs, which move: nothing of it hangs lower than this share of its bearer. */
const LOWEST = 0.6;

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

/** Points of what hangs at the back, as they are on a body that stands. */
function standing(body: BakedBody, points: readonly Vector3[]): readonly Vector3[] {
  const bone = Matrix.FromArray(body.sockets.get(SOCKET_BACK)!, body.clips.get("idle")!.start * 16);
  return points.map((point) => Vector3.TransformCoordinates(point, bone));
}
const inThrees = (numbers: readonly number[]) => Array.from({ length: numbers.length / 3 }, (_, index) => Vector3.FromArray(numbers, index * 3));
const least = (points: readonly Vector3[], axis: "x" | "y" | "z") => points.reduce((low, point) => Math.min(low, point[axis]), Infinity);
const most = (points: readonly Vector3[], axis: "x" | "y" | "z") => points.reduce((high, point) => Math.max(high, point[axis]), -Infinity);

describe.each(FIGHTERS)("what is strapped to the back of %s's %s", (band, recruitId) => {
  it.each(PRIZES)("lies against it, clear of the legs, its straps before the chest and round the thing: %s", async (prize) => {
    const figure = campLooks().lookFor(band).figureOf({ recruitId })!;
    const body = atOnce(bakeBody(figure.body, await models.get(figure.body), scene, new Set(["idle"]), { spare: 0 }));
    const thing: HeldModel = heldModelOf(await models.get(`models/props/${prize}.glb`), () => {});
    const { fit, straps } = burdenOn(standingIn(body, figure.show, "idle")!, thing, [], scene)!;
    const placed = standing(body, thing.corners.map((corner) => Vector3.TransformCoordinates(corner, fit)));
    const flesh = inThrees(bodyPointsOf(body, figure.show, ARMS).as(body.rows.read(body.clips.get("idle")!.start)));
    const before = flesh.filter(({ x, y }) => x >= least(placed, "x") && x <= most(placed, "x") && y >= least(placed, "y") && y <= most(placed, "y"));
    expect(Math.abs(least(before, "z") - most(placed, "z"))).toBeLessThan(CLOSE);
    expect(least(placed, "y")).toBeGreaterThan(body.height * LOWEST);
    const leather = standing(body, straps.meshes.flatMap(({ mesh }) => inThrees([...mesh.getVerticesData("position")!])).map((corner) => Vector3.TransformCoordinates(corner, fit)));
    expect(most(leather, "z")).toBeGreaterThan(0);
    expect(least(leather, "z")).toBeLessThan(least(placed, "z") + CLOSE);
  });
});
