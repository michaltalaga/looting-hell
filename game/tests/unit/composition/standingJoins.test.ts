import { readFileSync } from "node:fs";
import { join } from "node:path";
import { NullEngine, Scene } from "@babylonjs/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { TRIAL_FIGURES } from "../../../src/composition/trialFigures";
import { bakeBody } from "../../../src/presentation/battle/babylon/bakedBody";
import type { BakedBody } from "../../../src/presentation/battle/babylon/bakedBody";
import { ModelLibrary } from "../../../src/presentation/battle/babylon/modelLibrary";
import { STANDING, STANDING_RATES } from "../../../src/presentation/battle/babylon/standing";
import { DRESSED_MODELS } from "../../../src/themes/trialBattle/dressedModels";
import { atOnce } from "../support/atOnce";
import { DRESSED_FIGHTERS } from "../support/dressedFighters";

const PUBLIC = join(import.meta.dirname, "../../../public");
/** How far a joint may jump as one thing somebody does follows another, in metres: less than anyone sees. */
const SEEN = 0.02;
/** How far one of them has to be moved on the way, in metres, to be worth doing. */
const PLAIN = 0.08;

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

/** How far the joint that moves most is between two rows, in metres. */
function moved({ joints }: BakedBody, one: number, other: number): number {
  return Math.max(...joints.map((joint) => Math.hypot(...[0, 1, 2].map((axis) => joint[one * 3 + axis]! - joint[other * 3 + axis]!))));
}

describe.each(Object.entries(TRIAL_FIGURES))("standing about, as the %s figures do", (look, figures) => {
  const dressed = look === "pixelByScript" ? DRESSED_FIGHTERS : Object.keys(DRESSED_MODELS.smooth);
  it.each([...dressed, "flayer"])("%s goes from breathing to each other thing and back without a jump", async (kind) => {
    const { body: model } = figures(kind)!;
    const body = atOnce(bakeBody(model, await library.get(model), scene, new Set(STANDING), { rates: STANDING_RATES }));
    expect([...body.clips.keys()].sort()).toEqual([...STANDING].sort());
    const breathing = body.clips.get(STANDING[0]!)!;
    for (const [name, { start, end }] of body.clips) {
      expect(moved(body, start, breathing.start), `${name} begins`).toBeLessThan(SEEN);
      expect(moved(body, end, breathing.start), `${name} ends`).toBeLessThan(SEEN);
      if (name === STANDING[0]) continue;
      const furthest = Math.max(...Array.from({ length: end - start }, (_, row) => moved(body, start + row, breathing.start)));
      expect(furthest, name).toBeGreaterThan(PLAIN);
    }
  });
});
