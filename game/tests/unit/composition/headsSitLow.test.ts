import { afterAll, describe, expect, it } from "vitest";
import { FigureFiles } from "../../../admin/lootingHell/wardrobe/figureFiles";
import { DRESSED_MODELS } from "../../../src/themes/lootingHell/figures/dressedModels";
import { cornersOn } from "../support/boneCorners";
import { GAME } from "../support/publicFiles";
import { sceneOfModels } from "../support/sceneOfModels";

/** What hides a neck behind a beard. */
const BEARDED = /\/(beard|head-goat)/;
/** A chin is this near to the middle of a head, from side to side, in metres, and in its front half. */
const IN_THE_MIDDLE = 0.02;
/** How far under the joint that a head turns on its chin is, in metres, as in a person: set 7 cm higher, a head stood on a neck three times as long. */
const UNDER_ITS_JOINT = { least: 0.05, most: 0.095 };

const { library: models } = sceneOfModels(afterAll);

/** How far a figure's chin is under its head's joint, as its model was made, in metres. */
async function chinUnder(model: string): Promise<number> {
  const { meshes, transformNodes } = await models.get(model);
  const face = cornersOn(meshes, new Set(["head"])).filter(({ x }) => Math.abs(x) < IN_THE_MIDDLE);
  const depths = face.map(({ z }) => z);
  const halfway = (Math.min(...depths) + Math.max(...depths)) / 2;
  return transformNodes.find(({ name }) => name === "head")!.getAbsolutePosition().y - Math.min(...face.filter(({ z }) => z > halfway).map(({ y }) => y));
}

const barefaced = (await new FigureFiles(GAME).figures()).filter(({ outfit }) => !outfit.worn.some(({ model }) => BEARDED.test(model)));

describe("a figure sculpted for pixel art", () => {
  it.each(barefaced)("has a neck no longer than people have: $id", async ({ id }) => {
    const under = await chinUnder(DRESSED_MODELS.sculpted[id]!.body);
    expect(under).toBeGreaterThan(UNDER_ITS_JOINT.least);
    expect(under).toBeLessThan(UNDER_ITS_JOINT.most);
  });
});
