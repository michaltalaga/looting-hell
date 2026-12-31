import { NullEngine, Scene } from "@babylonjs/core";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { campLooks } from "../../../src/composition/campLooks";
import { SOCKETS } from "../../../src/domain/model/look";
import type { BakedBody } from "../../../src/presentation/battle/babylon/bakedBody";
import { bakeBody } from "../../../src/presentation/battle/babylon/bakedBody";
import { heldModelOf } from "../../../src/presentation/battle/babylon/heldMeshes";
import { ModelLibrary } from "../../../src/presentation/battle/babylon/modelLibrary";
import { bodyPointsOf } from "../../../src/presentation/figures/bodyPoints";
import type { HeldModel } from "../../../src/presentation/figures/heldModel";
import { burdenOn } from "../../../src/presentation/figures/onBody/burden";
import { standingIn } from "../../../src/presentation/figures/onBody/standing";
import { Matrix, spotIn } from "../../../src/presentation/space/matrix";
import { Vector3 } from "../../../src/presentation/space/vector3";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { atOnce } from "../support/atOnce";
import { PLAYED_WARBANDS } from "../support/warbands";

const PUBLIC = join(import.meta.dirname, "../../../public");
/** What is seen on a back: how it is there, how low it may hang, as a share of how high its bearer's shoulders are, clear of the legs, which move, and how deep it may press into what they wear, and hang no farther off it, in metres. */
const BORNE = [["iron-strongbox", "strapped", 0.81, 0.03], ["gilded-reliquary", "strapped", 0.81, 0.03], [LOOTING_HELL.pack!, "worn", 0.73, 0.06]] as const;
/** Everybody whom a player may send. */
const FIGHTERS = PLAYED_WARBANDS.flatMap(({ id, recruits }) => recruits.map((recruit) => [id, recruit.id] as const));
const ARMS = /arm|hand|thumb|index|middle|ring|pinky/u;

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
  const bone = Matrix.FromArray(body.sockets.get(SOCKETS.back)!, body.clips.get("idle")!.start * 16);
  return points.map((point) => spotIn(point, bone));
}
const inThrees = (numbers: readonly number[]) => Array.from({ length: numbers.length / 3 }, (_, index) => Vector3.FromArray(numbers, index * 3));
const least = (points: readonly Vector3[], axis: "x" | "y" | "z") => points.reduce((low, point) => Math.min(low, point[axis]), Infinity);
const most = (points: readonly Vector3[], axis: "x" | "y" | "z") => points.reduce((high, point) => Math.max(high, point[axis]), -Infinity);

describe.each(FIGHTERS)("what is on the back of %s's %s", (band, recruitId) => {
  it.each(BORNE)("lies against it, clear of the legs, its straps before the chest and round the thing: %s, %s", async (borne, how, lowest, close) => {
    const figure = campLooks().lookFor(band).figureOf({ recruitId })!;
    const body = atOnce(bakeBody(figure.body, await models.get(figure.body), scene, new Set(["idle"]), { spare: 0 }));
    const thing: HeldModel = heldModelOf(await models.get(`models/props/${borne}.glb`), () => {});
    const bearer = standingIn(body, figure.show, "idle")!;
    const { fit, straps } = burdenOn(bearer, thing, how, [])!;
    const placed = standing(body, thing.corners.map((corner) => spotIn(corner, fit)));
    const flesh = inThrees(bodyPointsOf(body, figure.show, ARMS).as(body.rows.read(body.clips.get("idle")!.start)));
    const before = flesh.filter(({ x, y }) => x >= least(placed, "x") && x <= most(placed, "x") && y >= least(placed, "y") && y <= most(placed, "y"));
    expect(Math.abs(least(before, "z") - most(placed, "z"))).toBeLessThan(close);
    expect(least(placed, "y")).toBeGreaterThan(bearer.shoulders * lowest);
    const leather = standing(body, inThrees(straps.corners).map((corner) => spotIn(corner, fit)));
    expect(most(leather, "z")).toBeGreaterThan(0);
    expect(least(leather, "z")).toBeLessThan(least(placed, "z") + (how === "worn" ? most(placed, "z") - least(placed, "z") : close));
  });
});
