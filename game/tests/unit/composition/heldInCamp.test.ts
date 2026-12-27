import { readFileSync } from "node:fs";
import { join } from "node:path";
import { NullEngine, Scene, Vector3 } from "@babylonjs/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { TRIAL_FIGURES } from "../../../src/composition/trialFigures";
import type { BakedBody } from "../../../src/presentation/battle/babylon/bakedBody";
import { bakeBody } from "../../../src/presentation/battle/babylon/bakedBody";
import { ModelLibrary } from "../../../src/presentation/battle/babylon/modelLibrary";
import { PUT_AWAY } from "../../../src/presentation/battle/babylon/shots/bowstring";

const PUBLIC = join(import.meta.dirname, "../../../public");
const CLIPS = "models/camp/clips-woman.glb";
/** Clips made for empty hands, in which fighters in camp keep hold of their weapons, and ones for which they put them down. */
const TALKING = ["talk", "nod", "refuse"];
const HANDS_FULL = ["crouch", "sit", "lie", "bear-front"];
/** How far a hand's middle may slip along what it holds as the arms are moved clear of the body, in metres. */
const SLIPS = 0.06;
/** Nobody's joints are further apart than this, in metres. */
const TALLEST = 2.2;

let engine: NullEngine;
let scene: Scene;
let body: BakedBody;

beforeAll(async () => {
  engine = new NullEngine();
  scene = new Scene(engine);
  const library = new ModelLibrary(scene, (url) => Promise.resolve(new Uint8Array(readFileSync(join(PUBLIC, url)))));
  const [own, lent] = await Promise.all([library.get(TRIAL_FIGURES.smooth("mob-archer")!.body), library.get(CLIPS)]);
  const steps = bakeBody("archer", own, scene, new Set(["idle", ...TALKING, ...HANDS_FULL]), { lent: { groups: lent.animationGroups, after: "idle" } });
  for (let step = steps.next();; step = steps.next()) {
    if (!step.done) continue;
    body = step.value;
    break;
  }
});

afterAll(() => {
  scene.dispose();
  engine.dispose();
});

const jointAt = (bone: string, row: number) => {
  const index = body.skeleton.bones.filter((each) => each.getTransformNode()).findIndex(({ name }) => name === bone);
  return Vector3.FromArray(body.joints[index]!, row * 3);
};
const rowsOf = (clip: string) => {
  const { start, end } = body.clips.get(clip)!;
  return Array.from({ length: end - start + 1 }, (_, index) => start + index);
};

describe("an archer in the camp", () => {
  it("has the bow in the left hand while it talks, as when it stands", () => {
    const from = (row: number) => Vector3.Distance(jointAt("socket_hand_r", row), jointAt("hand_l", row));
    const usual = from(rowsOf("idle")[0]!);
    expect(usual).toBeLessThan(0.15);
    for (const clip of TALKING) for (const row of rowsOf(clip)) expect(Math.abs(from(row) - usual), `${clip} ${row}`).toBeLessThan(SLIPS);
  });

  it("has nothing in its hands that was put away, nor a joint that isn't its body's", () => {
    for (const clip of [...TALKING, ...HANDS_FULL]) {
      for (const row of rowsOf(clip)) {
        const heights = body.joints.map((joint) => joint[row * 3 + 1]!);
        expect(Math.min(...heights), clip).toBeGreaterThan(PUT_AWAY);
        for (const axis of [0, 1, 2]) {
          const places = body.joints.map((joint) => joint[row * 3 + axis]!);
          expect(Math.max(...places) - Math.min(...places), clip).toBeLessThan(TALLEST);
        }
      }
    }
  });
});
