import { readFileSync } from "node:fs";
import { join } from "node:path";
import { NullEngine, Ray, Scene, Vector3 } from "@babylonjs/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { campLooks } from "../../../src/composition/campLooks";
import { homeForWarband } from "../../../src/domain/model/home";
import { ModelLibrary } from "../../../src/presentation/battle/babylon/modelLibrary";
import { CampStage } from "../../../src/presentation/camp/babylon/campStage";
import type { CampSceneModel } from "../../../src/presentation/camp/campScene";
import { deckAt, inStream, layRoad } from "../../../src/presentation/camp/road/roadPlan";
import { Whereabouts } from "../../../src/presentation/camp/road/whereabouts";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { building, fighter, YET_TO_FIGHT } from "../presentation/camp/campFixtures";
import { solidsOf } from "../support/campSolids";

const PUBLIC = join(import.meta.dirname, "../../../public");
const BAND = 14;
/** How often everybody is looked at, in seconds, and for how long after each change. */
const LOOK = 0.1;
const LONG = 90;
/** The body of somebody walking is this wide to either side, in metres. */
const BODY = 0.18;
/** So near to where they set off or are bound, in metres, they may touch what they sit at or lie on: the corners of a bed are as far from its middle, with their own width. */
const AT_ITS_ENDS = 1.25;
/** How far off its planks the feet may be on the bridge, looked at from so high, in metres. */
const ON_THE_DECK = 0.08;
const SKY = 10;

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

describe("walking about the camp", () => {
  it.each(LOOTING_HELL.warbandTypes)("takes nobody of $id through anything that stands there, nor into the stream", async (warband) => {
    // How they look has no part in where they go.
    const look = { ...campLooks().lookFor(warband.id), figureOf: () => null };
    const improvements = homeForWarband(LOOTING_HELL.home, warband.id).improvements;
    const plan = layRoad(improvements.map(({ id }) => ({ id, heals: Boolean(look.lifeAt(id).beds) })));
    const drawing = { spotlight: () => undefined, ring: () => undefined, stand: () => undefined, openGround: () => undefined, still: () => undefined, update: () => undefined };
    // The buildings are up at once, and then everybody walks.
    let isStill = true;
    const whereabouts = new Whereabouts();
    const stage = new CampStage(scene, plan, look, library, () => drawing as never, whereabouts, { changed: () => undefined, rested: () => undefined, hear: () => undefined, clear: () => ({ right: 0, up: 0, wide: 1, high: 1 }), still: () => isStill });
    // Whoever goes round several places has others to walk to: `nobodyWalksIntoAnything.test.ts` watches them.
    const walkers = () => stage.walkers.filter(({ id }) => !whereabouts.rounds.has(id));
    const healers = improvements.flatMap(({ id }) => (look.lifeAt(id).beds ? [id] : []));
    const all = improvements.map(({ id }) => id);
    const camp = (hurt: number, standing: readonly string[]): CampSceneModel => ({
      buildings: all.map((id) => building(id, standing.includes(id) ? 1 : 0)),
      band: Array.from({ length: BAND }, (_, index) => fighter(`f${index}`, { recruitId: warband.recruits[index % warband.recruits.length]!.id, leader: index === 0, recovering: index > 0 && index <= hurt })),
      dead: [],
      lastBattle: YET_TO_FIGHT,
      missions: [],
      selected: null,
    });
    const walkedInto: string[] = [];
    let walks = 0;
    // Everybody well, three hurt, the buildings raised, all of them torn down round the hurt, the healer's back, everybody well again.
    for (const model of [camp(0, healers), camp(3, healers), camp(3, all), camp(3, []), camp(3, healers), camp(0, all), camp(0, healers)]) {
      isStill = true;
      stage.build(model.buildings);
      await expect.poll(() => stage.loading).toBe(false);
      const from = new Map(stage.places.map(({ id, ground }) => [id, ground]));
      isStill = false;
      const bound = stage.settle(model, true);
      const near = solidsOf(stage, plan);
      for (let now = 0; now < LONG; now += LOOK) {
        stage.update(LOOK, 1, true);
        for (const { id, ground } of walkers()) {
          const [start, end] = [from.get(id) ?? ground, bound.get(id)!];
          if ([start, end].some(({ x, z }) => Math.hypot(ground.x - x, ground.z - z) < AT_ITS_ENDS)) continue;
          walks += 1;
          if (inStream(ground) > 0.5 && deckAt(plan, ground) === null) walkedInto.push(`${id} the stream`);
          if (near(ground.x, ground.z).some((point) => Math.hypot(point.x - ground.x, point.z - ground.z) < BODY)) walkedInto.push(`${id} at ${ground.x.toFixed(1)}, ${ground.z.toFixed(1)}`);
        }
      }
      expect(walkers()).toEqual([]);
    }
    expect(walks).toBeGreaterThan(100);
    expect([...new Set(walkedInto)]).toEqual([]);
  });

  it("goes over the bridge on its planks", async () => {
    const plan = layRoad([]);
    const { meshes } = await library.get(campLooks().lookFor("mad-megs-mob").models.bridge);
    for (const out of [-3.9, -2, 0, 2, 3.9]) {
      const down = new Ray(new Vector3(0, SKY, out), Vector3.Down(), SKY);
      const planks = SKY - Math.min(...meshes.map((mesh) => down.intersectsMesh(mesh)).filter(({ hit }) => hit).map(({ distance }) => distance));
      expect(Math.abs((deckAt(plan, { x: plan.bridge.x, z: plan.bridge.z + out }) ?? Number.NaN) - planks), `${out}`).toBeLessThan(ON_THE_DECK);
    }
  });
});
