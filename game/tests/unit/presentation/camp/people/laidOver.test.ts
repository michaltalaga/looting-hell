import { describe, expect, it } from "vitest";
import type { Move } from "../../../../../src/presentation/camp/people/laidOver";
import { layOver } from "../../../../../src/presentation/camp/people/laidOver";
import type { PoseLayer } from "../../../../../src/presentation/camp/road/poses";
import { plainly, POSES } from "../../../../../src/presentation/camp/road/poses";
import type { Body } from "../../../../../src/presentation/figures/body";
import { BodyRows } from "../../../../../src/presentation/figures/bodyRows";
import { Matrix } from "../../../../../src/presentation/space/matrix";

const BONES = ["spine_03", "neck_01", "clavicle_l"] as const;
/** The chest of whoever walks is ahead of the one who looks round standing still, so far, in metres. */
const AHEAD = 0.5;
const HEAD = { from: "neck_01", on: "spine_03" } as const;

/** A body with a chest that a neck and an arm hang from, which walks in its first row and looks up in its second. */
const rows = new BodyRows({
  recordings: [{
    data: Float32Array.from([
      ...[Matrix.Translation(0, 1, AHEAD), Matrix.Translation(0, 1.4, AHEAD), Matrix.Translation(0.2, 1.2, AHEAD + 0.3), Matrix.Identity()],
      ...[Matrix.Translation(0, 1, 0), Matrix.RotationY(0.8).multiply(Matrix.Translation(0, 1.4, 0)), Matrix.Translation(0.2, 1.3, 0), Matrix.Identity()],
    ].flatMap(({ m }) => Array.from(m))),
    meshInverse: Matrix.Identity(),
    written: () => undefined,
  }],
  sockets: new Map(),
  joints: [],
  bones: BONES,
  parents: [-1, 0, 0],
  spareFrom: 2,
  count: 2,
});
const body = { rows } as Partial<Body> as Body;
const LOOKS: Move = { body, rows: { start: 1, end: 1, rate: 1 } };

/** Where each bone is of somebody who walks with this laid over it. */
function heldWith(layer: Omit<PoseLayer, "clip" | "at">) {
  const held = rows.read(0);
  layOver(held, body, { ...POSES.stand, over: [{ clip: "look-up", at: 0, ...layer }] }, () => LOOKS);
  const boneAt = (name: (typeof BONES)[number]) => [...rows.bonesOf(held, 0).slice(BONES.indexOf(name) * 16, (BONES.indexOf(name) + 1) * 16)].map((value) => Math.round(value * 1e4) / 1e4);
  return { spine_03: boneAt("spine_03"), neck_01: boneAt("neck_01"), clavicle_l: boneAt("clavicle_l") };
}
const WALKING = heldWith({ share: 0 });

describe("a move laid over how somebody walks", () => {
  it("may show in the head alone, which turns on the shoulders of whoever walks, while all the rest of them walks on", () => {
    const looking = heldWith({ share: 1, only: HEAD });
    expect([looking.spine_03, looking.clavicle_l]).toEqual([WALKING.spine_03, WALKING.clavicle_l]);
    expect(looking.neck_01.slice(12, 15)).toEqual(WALKING.neck_01.slice(12, 15));
    expect(looking.neck_01).not.toEqual(WALKING.neck_01);
    expect(looking.neck_01.slice(0, 12)).toEqual(heldWith({ share: 1 }).neck_01.slice(0, 12));
  });

  it("may leave one limb as it was, or change all of them", () => {
    const but = heldWith({ share: 1, keeps: { from: "clavicle_l", on: "spine_03" } });
    expect(but.spine_03).toEqual(heldWith({ share: 1 }).spine_03);
    expect(but.clavicle_l.slice(12, 15)).toEqual([0.2, 1.2, 0.3]);
  });

  it("doesn't stand for all of somebody whose moves can't be laid over each other, where it shows in one limb", () => {
    expect(plainly({ ...POSES.stand, over: [{ clip: "look-up", at: 0, share: 1, only: HEAD }] }).clip).toBe(POSES.stand.clip);
    expect(plainly({ ...POSES.stand, over: [{ clip: "look-up", at: 0, share: 1 }] }).clip).toBe("look-up");
  });
});
