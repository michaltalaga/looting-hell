import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Matrix, NullEngine, Scene, Vector3 } from "@babylonjs/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { campLooks } from "../../../src/composition/campLooks";
import { TRIAL_FIGURES } from "../../../src/composition/trialFigures";
import { bakeBody } from "../../../src/presentation/battle/babylon/bakedBody";
import type { BakedBody } from "../../../src/presentation/battle/babylon/bakedBody";
import { ModelLibrary } from "../../../src/presentation/battle/babylon/modelLibrary";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { DRESSED_MODELS } from "../../../src/themes/trialBattle/dressedModels";
import { TRIAL_BANDS } from "../../../src/themes/trialBattle/trialBands";

const PUBLIC = join(import.meta.dirname, "../../../public");
/** The share of a body's skin and clothes that may be in the ground, such as hands, heels and the hem of a cloak, and how deep the rest may be, in metres. */
const LOOSE = 0.1;
const DEEP = 0.08;
/** How high the middle of a body that lies may be, in metres: any higher and it hangs in the air. */
const HIGH = 0.4;
/** Comes out of the ground, so it lies half in it. */
const FROM_THE_GROUND = new Set(["worm"]);
/** Everyone a battle fields in these looks: the trial's fighters, and those that only missions field. */
const KINDS = [...new Set([...TRIAL_BANDS.flatMap((band) => band.recruits.map((recruit) => recruit.id)), ...Object.keys(DRESSED_MODELS.smooth)])].filter((kind) => !FROM_THE_GROUND.has(kind));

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

/** How high every point of a body's skin and clothes is as it is drawn in this row, from the lowest up, in metres. */
function heights({ parts }: BakedBody, show: readonly string[], row: number): number[] {
  return parts.filter(({ name }) => show.includes(name)).flatMap(({ mesh, manager, world }) => {
    const texture = manager.texture!;
    const recorded = texture.getInternalTexture()!._bufferView as Float32Array;
    const start = row * texture.getSize().width * 4;
    const read = (kind: string) => mesh.getVerticesData(kind)!;
    const [corners, bones, weights] = [read("position"), read("matricesIndices"), read("matricesWeights")] as const;
    return Array.from({ length: corners.length / 3 }, (_, corner) => {
      const at = Vector3.FromArray(corners, corner * 3);
      const moved = [0, 1, 2, 3].reduce((sum, bone) => sum.addInPlace(Vector3.TransformCoordinates(at, Matrix.FromArray(recorded, start + bones[corner * 4 + bone]! * 16)).scaleInPlace(weights[corner * 4 + bone]!)), new Vector3());
      return Vector3.TransformCoordinates(moved, world).y;
    });
  }).toSorted((one, other) => one - other);
}

function expectToLie(body: BakedBody, show: readonly string[], row: number): void {
  const skin = heights(body, show, row);
  expect(skin[Math.floor(skin.length * LOOSE)]).toBeGreaterThan(-DEEP);
  expect(skin[Math.floor(skin.length / 2)]).toBeGreaterThan(0);
  expect(skin[Math.floor(skin.length / 2)]).toBeLessThan(HIGH);
}

describe.each(Object.entries(TRIAL_FIGURES))("lying, as the %s figures do", (_look, figures) => {
  const bodies = new Map(KINDS.map((kind) => [figures(kind)?.body, kind]));

  it.each([...bodies.values()])("%s falls on the ground, not into it", async (kind) => {
    const figure = figures(kind)!;
    const body = bakeBody(figure.body, await library.get(figure.body), scene, new Set(["death"]));
    expectToLie(body, figure.show, body.clips.get("death")!.end);
  });

  const camps = campLooks(figures);
  const band = LOOTING_HELL.warbandTypes.flatMap(({ id, recruits }) => recruits.map((recruit) => [recruit.id, camps.lookFor(id).figureOf(recruit.id)!] as const));
  it.each(band)("%s lies in a sickbed and before the gate of Hell on what is there, not in it", async (_name, { body: model, show, campClips }) => {
    const [container, lent] = [await library.get(model), await library.get(campClips!)];
    const body = bakeBody(model, container, scene, new Set(["lie", "get-up"]), { lent: { groups: lent.animationGroups, after: "idle" } });
    for (const clip of ["lie", "get-up"]) expectToLie(body, show, body.clips.get(clip)!.start);
  });
});
