import { readFileSync } from "node:fs";
import { join } from "node:path";
import { NullEngine, Scene } from "@babylonjs/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { FigureFiles } from "../../../admin/lootingHell/wardrobe/figureFiles";
import { ModelLibrary } from "../../../src/presentation/battle/babylon/modelLibrary";
import { DRESSED_MODELS } from "../../../src/themes/trialBattle/dressedModels";
import { cornersOn } from "../support/boneCorners";

const GAME = join(import.meta.dirname, "../../..");
const PUBLIC = join(GAME, "public");
/** What hides a neck behind a beard, which is shorter in pixel art. */
const BEARDED = /\/(beard|head-goat)/;
/** A chin is this near to the middle of a head, from side to side, in metres, and in its front half. */
const IN_THE_MIDDLE = 0.02;
/** A chin may be this much higher or lower than in full quality, in metres. Set 7 cm higher, a head stood on a neck three times as long. */
const AS_HIGH = 0.02;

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

/** How high a figure's chin is as its model was made, in metres. */
async function chinOf(model: string): Promise<number> {
  const face = cornersOn((await models.get(model)).meshes, new Set(["head"])).filter(({ x }) => Math.abs(x) < IN_THE_MIDDLE);
  const depths = face.map(({ z }) => z);
  const halfway = (Math.min(...depths) + Math.max(...depths)) / 2;
  return Math.min(...face.filter(({ z }) => z > halfway).map(({ y }) => y));
}

const barefaced = (await new FigureFiles(GAME).figures()).filter(({ outfit }) => !outfit.worn.some(({ model }) => BEARDED.test(model)));

describe("a figure sculpted for pixel art", () => {
  it.each(barefaced)("has a neck as long as in full quality: $id", async ({ id }) => {
    const [pixelArt, fullQuality] = [await chinOf(DRESSED_MODELS.sculpted[id]!.body), await chinOf(DRESSED_MODELS.smooth[id]!.body)];
    expect(Math.abs(pixelArt - fullQuality)).toBeLessThan(AS_HIGH);
  });
});
