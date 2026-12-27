import { readFileSync } from "node:fs";
import { join } from "node:path";
import { NullEngine, Scene } from "@babylonjs/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ModelLibrary } from "../../../src/presentation/battle/babylon/modelLibrary";
import { CampBand } from "../../../src/presentation/camp/babylon/campBand";
import type { Standing } from "../../../src/presentation/camp/road/ground";
import { besideOf } from "../../../src/presentation/camp/road/ground";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { building, fighter, YET_TO_FIGHT } from "../presentation/camp/campFixtures";
import { campStageOf } from "../support/campStages";
import type { Solid } from "../support/solids";
import { DrawnBand, shared, solidOf, surfaceOf } from "../support/solids";

const PUBLIC = join(import.meta.dirname, "../../../public");
const readModel = (url: string) => Promise.resolve(new Uint8Array(readFileSync(join(PUBLIC, url))));
/** More are hurt than there are beds laid out for, and enough of the others are up to fill every seat. */
const BAND = 34;
const HURT = 16;
/** The healer's highest level is the second. */
const LEVELS = [0, 1, 2];
const ASPECT = 1;
/** What comes over the ground as somebody is brought to a bed: a bearer steps past its head, the other comes up to its foot, each so wide to either side, in metres along the bed from its middle toward its foot. */
const BROUGHT = { from: -1.5, to: 3.1, wide: 0.28 } as const;
/** Bearers step over what is lower than this, but not over people, and are no taller than so, in metres. */
const OVER = { things: 0.5, people: 0.1, tall: 1.8 } as const;
/** Its room is filled with points so close that nothing fits between them, in metres. */
const CLOSE = 0.05;

let scene: Scene;
let library: ModelLibrary;
beforeEach(() => {
  scene = new Scene(new NullEngine());
  library = new ModelLibrary(scene, readModel);
});
afterEach(() => {
  vi.restoreAllMocks();
  scene.getEngine().dispose();
});

const upTo = (from: number, to: number) => Array.from({ length: Math.round((to - from) / CLOSE) + 1 }, (_, step) => from + step * CLOSE);

/** All the room that two bearers and their stretcher come through in the end, from this high up. */
function broughtTo(bed: Standing, over: number): Solid {
  const heights = upTo(over, OVER.tall);
  return solidOf(
    upTo(BROUGHT.from, BROUGHT.to).flatMap((out) => upTo(-BROUGHT.wide, BROUGHT.wide).flatMap((x) => {
      const spot = besideOf(bed, { x, out, turn: 0 });
      return heights.flatMap((height) => [spot.x, height, spot.z]);
    })),
  );
}

describe("room for two bearers at every bed", () => {
  it.each(LOOTING_HELL.warbandTypes)("$id, however many are hurt, with its buildings at every level", { timeout: 120_000 }, async ({ id: warbandId, recruits }) => {
    const shown = vi.spyOn(CampBand.prototype, "show");
    const { stage, improvements } = campStageOf(warbandId, scene, library);
    const drawn = new DrawnBand(library);
    const band = Array.from({ length: BAND }, (_, index) => fighter(`f${index}`, { recruitId: recruits[index % recruits.length]!.id, leader: index === 0, recovering: index > 0 && index <= HURT }));
    const solids = new Map<string, Solid>();
    const solidNamed = (name: string) => {
      const body = solids.get(name) ?? solidOf(surfaceOf(stage.models.meshesOf(name) ?? []));
      solids.set(name, body);
      return body;
    };
    const inTheWay = new Set<string>();
    for (const level of LEVELS) {
      const buildings = improvements.map(({ id, levels }) => building(id, Math.min(level, levels.length)));
      stage.build(buildings);
      stage.settle({ buildings, band, dead: [], lastBattle: YET_TO_FIGHT, missions: [], selected: null }, false);
      const cast = () => shown.mock.lastCall![0];
      await expect.poll(() => {
        stage.update(0, ASPECT, true);
        return !stage.loading && stage.band.poses.length === cast().length;
      }).toBe(true);
      const things = stage.models.names.filter((name) => !name.startsWith("bed ")).map((name) => ({ name, body: solidNamed(name) }));
      const people = drawn.now(stage.band, () => []).map(({ body }, index) => ({ ...cast()[index]!, body }));
      const lying = people.filter(({ pose }) => pose.clip === "lie");
      expect(lying).toHaveLength(HURT);
      for (const bed of lying) {
        const [overThings, overPeople] = [broughtTo(bed, OVER.things), broughtTo(bed, OVER.people)];
        for (const { name, body } of things) if (shared(overThings, body) > 0) inTheWay.add(`${name} by ${bed.id}'s bed at level ${level}`);
        // Whoever tends the wounded makes room.
        for (const { id, body, pose } of people) if (id !== bed.id && pose.clip !== "tend" && shared(overPeople, body) > 0) inTheWay.add(`${id} by ${bed.id}'s bed at level ${level}`);
      }
    }
    expect([...inTheWay]).toEqual([]);
  });
});
