import { readFileSync } from "node:fs";
import { join } from "node:path";
import { NullEngine, Scene, Vector3 } from "@babylonjs/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { campLooks } from "../../../src/composition/campLooks";
import { TRIAL_FIGURES } from "../../../src/composition/trialFigures";
import { bakeBody } from "../../../src/presentation/battle/babylon/bakedBody";
import type { BakedBody } from "../../../src/presentation/battle/babylon/bakedBody";
import { ModelLibrary } from "../../../src/presentation/battle/babylon/modelLibrary";
import { POSES } from "../../../src/presentation/camp/road/poses";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { VILLAGERS } from "../../../src/themes/lootingHell/villagers";
import { atOnce } from "../support/atOnce";
import { skinOf } from "../support/bakedSkin";
import type { SkinPoint } from "../support/bakedSkin";

const PUBLIC = join(import.meta.dirname, "../../../public");
const { clip: FOLDED } = POSES["fold-arms"];
/** Every so many rows are looked at. */
const EVERY = 30;
/** The left forearm is at least so far before the right one where they cross, its wrist hardly short of the other one, in metres. */
const OVER = 0.01;
const SHORT = 0.06;
/** The arm underneath touches the clothes on the chest or belly, or nearly, in metres: neither hangs in the air. */
const TOUCHES = 0.05;
/** Nobody's wrist or elbow moves further from one row to the next, nor from the last to the first, in metres. */
const SMOOTH = 0.01;
const JOINTS = ["lowerarm_r", "hand_r", "lowerarm_l", "hand_l"] as const;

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

/** Where a body's elbows and wrists are, row by row. */
function armsOf({ skeleton, joints }: BakedBody): (joint: (typeof JOINTS)[number], row: number) => Vector3 {
  const places = new Map(skeleton.bones.filter((bone) => bone.getTransformNode()).map(({ name }, index) => [name, joints[index]!]));
  return (joint, row) => Vector3.FromArray(places.get(joint)!, row * 3);
}

/** How far the second of two lines is before the first where they cross, as seen from the front. */
function before([a, b]: readonly [Vector3, Vector3], [c, d]: readonly [Vector3, Vector3]): number {
  const [one, other] = [b.subtract(a), d.subtract(c)];
  const turn = one.x * other.y - one.y * other.x;
  const share = (way: Vector3) => ((c.x - a.x) * way.y - (c.y - a.y) * way.x) / turn;
  return Vector3.Lerp(c, d, share(one)).z - Vector3.Lerp(a, b, share(other)).z;
}

const movedBy = ({ shares }: SkinPoint, bones: RegExp) => [...shares].reduce((sum, [bone, share]) => (bones.test(bone) ? sum + share : sum), 0);
const nearest = (points: readonly Vector3[], others: readonly Vector3[]) => Math.min(...points.map((point) => Math.min(...others.map((other) => Vector3.DistanceSquared(point, other))))) ** 0.5;

const { smooth, pixel } = TRIAL_FIGURES;
describe.each(Object.entries({ smooth, pixel }))("whoever folds their arms, as the %s figures", (_look, figures) => {
  const looks = campLooks(figures);
  const people = [
    ...LOOTING_HELL.warbandTypes.flatMap(({ id, recruits }) => recruits.map((recruit) => [recruit.id, looks.lookFor(id).figureOf({ recruitId: recruit.id })!] as const)),
    ...[...VILLAGERS.keys()].map((id) => [id, looks.lookFor(LOOTING_HELL.warbandTypes[0]!.id).figureOf({ villagerId: id })!] as const),
  ];

  it.each(people)("%s has one over the other, on their chest", async (_id, figure) => {
    const lent = { groups: (await library.get(figure.campClips!)).animationGroups, after: POSES.stand.clip };
    const body = atOnce(bakeBody(figure.body, await library.get(figure.body), scene, new Set([FOLDED]), { lent }));
    const { start, end } = body.clips.get(FOLDED)!;
    const arms = armsOf(body);
    const skin = skinOf(body, figure.show);
    const trunk = skin.filter((point) => movedBy(point, /^(pelvis|spine)/) > 0.9);
    const under = skin.filter((point) => movedBy(point, /^(lowerarm|hand)_(.*_)?r$/) > 0.7);
    for (let row = start; row <= end; row += EVERY) {
      const [rightElbow, rightWrist, leftElbow, leftWrist] = JOINTS.map((joint) => arms(joint, row)) as [Vector3, Vector3, Vector3, Vector3];
      expect(before([rightElbow, rightWrist], [leftElbow, leftWrist]), `row ${row - start}: the left before the right`).toBeGreaterThan(OVER);
      expect((rightWrist.x - leftWrist.x) * Math.sign(rightElbow.x - leftElbow.x), `row ${row - start}: past each other`).toBeLessThan(SHORT);
      expect(nearest(under.map(({ at }) => at(row)), trunk.map(({ at }) => at(row))), `row ${row - start}: off the chest`).toBeLessThan(TOUCHES);
    }
    for (let row = start; row <= end; row += 1) for (const joint of JOINTS) expect(Vector3.Distance(arms(joint, row), arms(joint, row === end ? start : row + 1)), `${joint}, row ${row - start}`).toBeLessThan(SMOOTH);
  });
});
