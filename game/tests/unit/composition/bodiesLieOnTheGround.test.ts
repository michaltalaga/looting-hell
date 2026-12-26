import { readFileSync } from "node:fs";
import { join } from "node:path";
import { NullEngine, Scene } from "@babylonjs/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { campLooks } from "../../../src/composition/campLooks";
import { TRIAL_FIGURES } from "../../../src/composition/trialFigures";
import { bakeBody } from "../../../src/presentation/battle/babylon/bakedBody";
import type { BakedBody } from "../../../src/presentation/battle/babylon/bakedBody";
import { FALLS } from "../../../src/presentation/battle/babylon/falls";
import { ModelLibrary } from "../../../src/presentation/battle/babylon/modelLibrary";
import { injuryMeshes } from "../../../src/presentation/battle/injuredFigure";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { TRIAL_BANDS } from "../../../src/themes/trialBattle/trialBands";
import { skinOf } from "../support/bakedSkin";
import { atOnce } from "../support/atOnce";
import { DRESSED_FIGHTERS } from "../support/dressedFighters";

const PUBLIC = join(import.meta.dirname, "../../../public");
/** The share of a body's skin and clothes that may be in the ground, such as hands, heels and the hem of a cloak, and how deep the rest may be, in metres. */
const LOOSE = 0.1;
const DEEP = 0.08;
/** How high the middle of a body that lies may be, in metres: any higher and it hangs in the air. */
const HIGH = 0.45;
/** Comes out of the ground, so it lies half in it. */
const FROM_THE_GROUND = new Set(["worm"]);
/** Everyone a battle fields in these looks: the trial's fighters, and those that only missions field. */
const KINDS = [...new Set([...TRIAL_BANDS.flatMap((band) => band.recruits.map((recruit) => recruit.id)), ...DRESSED_FIGHTERS])].filter((kind) => !FROM_THE_GROUND.has(kind));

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
function heights(body: BakedBody, show: readonly string[], row: number): number[] {
  return skinOf(body, show).map(({ at }) => at(row).y).toSorted((one, other) => one - other);
}

function expectToLie(body: BakedBody, show: readonly string[], row: number): void {
  const skin = heights(body, show, row);
  expect(skin[Math.floor(skin.length * LOOSE)]).toBeGreaterThan(-DEEP);
  expect(skin[Math.floor(skin.length / 2)]).toBeGreaterThan(0);
  expect(skin[Math.floor(skin.length / 2)]).toBeLessThan(HIGH);
}

describe.each(Object.entries(TRIAL_FIGURES))("lying, as the %s figures do", (_look, figures) => {
  const bodies = new Map(KINDS.map((kind) => [figures(kind)?.body, kind]));

  it.each([...bodies.values()])("%s falls on the ground, not into it, whichever way it falls", async (kind) => {
    const figure = figures(kind)!;
    const body = atOnce(bakeBody(figure.body, await library.get(figure.body), scene, new Set(FALLS), { leftOut: injuryMeshes(figure) }));
    expect(body.clips.size).toBeGreaterThan(0);
    for (const { end } of body.clips.values()) expectToLie(body, figure.show, end);
  });

  const camps = campLooks(figures);
  const band = LOOTING_HELL.warbandTypes.flatMap(({ id, recruits }) => recruits.map((recruit) => [recruit.id, camps.lookFor(id).figureOf({ recruitId: recruit.id })!] as const));
  it.each(band)("%s lies in a sickbed and before the gate of Hell on what is there, not in it", async (_name, figure) => {
    const [container, lent] = [await library.get(figure.body), await library.get(figure.campClips!)];
    const body = atOnce(bakeBody(figure.body, container, scene, new Set(["lie", "get-up"]), { lent: { groups: lent.animationGroups, after: "idle" }, leftOut: injuryMeshes(figure) }));
    for (const clip of ["lie", "get-up"]) expectToLie(body, figure.show, body.clips.get(clip)!.start);
  });
});
