import { afterAll, describe, expect, it } from "vitest";
import { DRESSED_MODELS } from "../../../src/themes/trialBattle/dressedModels";
import { cornersOn } from "../support/boneCorners";
import { sceneOfModels } from "../support/sceneOfModels";

/** A chin is this near to the middle of a head, and no further behind the nose, in metres. */
const IN_THE_MIDDLE = 0.02;
const BEHIND_THE_NOSE = 0.07;
/** A chin may be this much higher or lower than in full quality, in metres. Set 7 cm higher, a head stood on a neck three times as long. */
const AS_HIGH = 0.02;

const { library: models } = sceneOfModels(afterAll);

/** How high a figure's chin is as its model was made, in metres. */
async function chinOf(model: string): Promise<number> {
  const face = cornersOn((await models.get(model)).meshes, new Set(["head"])).filter(({ x }) => Math.abs(x) < IN_THE_MIDDLE);
  const nose = Math.max(...face.map(({ z }) => z));
  return Math.min(...face.filter(({ z }) => z > nose - BEHIND_THE_NOSE).map(({ y }) => y));
}

describe("a fighter sculpted for pixel art that is clear from near", () => {
  it.each(Object.entries(DRESSED_MODELS.clear))("has a neck as long as in full quality: %s", async (id, { body }) => {
    const inFullQuality = await chinOf(DRESSED_MODELS.smooth[id]!.body);
    expect(Math.abs((await chinOf(body)) - inFullQuality)).toBeLessThan(AS_HIGH);
  });
});
