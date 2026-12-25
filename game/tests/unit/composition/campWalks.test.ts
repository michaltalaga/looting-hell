import { readFileSync } from "node:fs";
import { join } from "node:path";
import { NullEngine, Ray, Scene, Vector3 } from "@babylonjs/core";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { campLooks } from "../../../src/composition/campLooks";
import { homeForWarband } from "../../../src/domain/model/home";
import { ModelLibrary } from "../../../src/presentation/battle/babylon/modelLibrary";
import { CampStage } from "../../../src/presentation/camp/babylon/campStage";
import { groundUnderfoot } from "../../../src/presentation/camp/babylon/roadLand";
import type { CampSceneModel } from "../../../src/presentation/camp/campScene";
import { deckAt, inStream, layRoad } from "../../../src/presentation/camp/road/roadPlan";
import type { RoadPlan } from "../../../src/presentation/camp/road/roadPlan";
import { Whereabouts } from "../../../src/presentation/camp/road/whereabouts";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { building, fighter } from "../presentation/camp/campFixtures";

const PUBLIC = join(import.meta.dirname, "../../../public");
const BAND = 14;
/** How often everybody is looked at, in seconds, and for how long after each change. */
const LOOK = 0.1;
const LONG = 90;
/** The body of somebody walking is this wide to either side, and between so high, in metres: legs step over lower things, and heads go under higher ones. */
const BODY = { wide: 0.18, from: 0.45, to: 1.6 } as const;
/** So near to where they set off or are bound, in metres, they may touch what they sit at or lie on. */
const AT_ITS_ENDS = 1.1;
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

/** All the points of what stands in the camp that somebody could walk into, sorted into squares a metre wide. */
function pointsOf(stage: CampStage, plan: RoadPlan): (x: number, z: number) => readonly Vector3[] {
  const squares = new Map<string, Vector3[]>();
  const key = (x: number, z: number) => `${Math.floor(x)} ${Math.floor(z)}`;
  for (const mesh of stage.models.drawn) {
    const corners = mesh.getVerticesData("position") ?? [];
    const world = mesh.computeWorldMatrix(true);
    for (let corner = 0; corner < corners.length; corner += 3) {
      const point = Vector3.TransformCoordinates(Vector3.FromArray(corners, corner), world);
      const up = point.y - groundUnderfoot(plan, point);
      if (up < BODY.from || up > BODY.to) continue;
      squares.set(key(point.x, point.z), [...(squares.get(key(point.x, point.z)) ?? []), point]);
    }
  }
  return (x, z) => [-1, 0, 1].flatMap((across) => [-1, 0, 1].flatMap((ahead) => squares.get(key(x + across, z + ahead)) ?? []));
}

describe("walking about the camp", () => {
  it.each(LOOTING_HELL.warbandTypes)("takes nobody of $id through anything that stands there, nor into the stream", { timeout: 60_000 }, async (warband) => {
    // How they look has no part in where they go.
    const look = { ...campLooks().lookFor(warband.id), figureOf: () => null };
    const improvements = homeForWarband(LOOTING_HELL.home, warband.id).improvements;
    const plan = layRoad(improvements.map(({ id }) => ({ id, heals: Boolean(look.lifeAt(id).beds) })));
    const still = { spotlight: () => undefined, ring: () => undefined, stand: () => undefined, still: () => undefined, update: () => undefined };
    const stage = new CampStage(scene, plan, look, library, () => still as never, new Whereabouts(), { changed: () => undefined, rested: () => undefined, hear: () => undefined, clear: () => ({ right: 0, up: 0, wide: 1, high: 1 }), still: () => true });
    const healers = improvements.flatMap(({ id }) => (look.lifeAt(id).beds ? [id] : []));
    const all = improvements.map(({ id }) => id);
    const camp = (hurt: number, standing: readonly string[]): CampSceneModel => ({
      buildings: all.map((id) => building(id, standing.includes(id) ? 1 : 0)),
      band: Array.from({ length: BAND }, (_, index) => fighter(`f${index}`, { recruitId: warband.recruits[index % warband.recruits.length]!.id, leader: index === 0, recovering: index > 0 && index <= hurt })),
      dead: [],
      missions: [],
      selected: null,
    });
    const walkedInto: string[] = [];
    let walks = 0;
    // Everybody well, three hurt, the buildings raised, all of them torn down round the hurt, the healer's back, everybody well again.
    for (const model of [camp(0, healers), camp(3, healers), camp(3, all), camp(3, []), camp(3, healers), camp(0, all), camp(0, healers)]) {
      stage.build(model.buildings);
      await vi.waitFor(() => expect(stage.loading).toBe(false), { timeout: 30_000 });
      const from = new Map(stage.places.map(({ id, ground }) => [id, ground]));
      const bound = stage.settle(model, true);
      const near = pointsOf(stage, plan);
      for (let now = 0; now < LONG; now += LOOK) {
        stage.update(LOOK, 1, true);
        for (const { id, ground } of stage.walkers) {
          const [start, end] = [from.get(id) ?? ground, bound.get(id)!];
          if ([start, end].some(({ x, z }) => Math.hypot(ground.x - x, ground.z - z) < AT_ITS_ENDS)) continue;
          walks += 1;
          if (inStream(ground) > 0.5 && deckAt(plan, ground) === null) walkedInto.push(`${id} the stream`);
          if (near(ground.x, ground.z).some((point) => Math.hypot(point.x - ground.x, point.z - ground.z) < BODY.wide)) walkedInto.push(`${id} at ${ground.x.toFixed(1)}, ${ground.z.toFixed(1)}`);
        }
      }
      expect(stage.walkers).toEqual([]);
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
