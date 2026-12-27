import { readFileSync } from "node:fs";
import { join } from "node:path";
import { NullEngine, Scene } from "@babylonjs/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ModelLibrary } from "../../../src/presentation/battle/babylon/modelLibrary";
import { CampBand } from "../../../src/presentation/camp/babylon/campBand";
import { STROLL, WALKS } from "../../../src/presentation/camp/onFoot/rooms";
import type { Pose } from "../../../src/presentation/camp/road/poses";
import { isLow } from "../../../src/presentation/camp/onFoot/upAndDown";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { building, fighter, YET_TO_FIGHT } from "../presentation/camp/campFixtures";
import { TOOL_AT_WORK } from "../support/atWork";
import { atEachStop, campStageOf } from "../support/campStages";
import type { Present } from "../support/overlaps";
import { Overlaps, present } from "../support/overlaps";
import type { Solid } from "../support/solids";
import { DrawnBand, shared, solidOf, surfaceOf } from "../support/solids";

const PUBLIC = join(import.meta.dirname, "../../../public");
const readModel = (url: string) => Promise.resolve(new Uint8Array(readFileSync(join(PUBLIC, url))));
/** Enough for somebody at every building's post, some of them hurt. */
const BAND = 24;
const HURT = 2;
/** A building that doesn't go as high stands at its highest. */
const LEVELS = [1, 2, 3];
const ASPECT = 1;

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

/** Where somebody's place is too near to something, it is luck whether they come and go without a brush: it depends on which foot and arm happen to be ahead. So a whole round of steps is looked at in the very place. */
describe("room to walk up to every place that somebody goes round to", () => {
  it.each(LOOTING_HELL.warbandTypes)("$id, with its buildings at every level", async ({ id: warbandId, recruits }) => {
    const shown = vi.spyOn(CampBand.prototype, "show");
    const { stage, improvements, whereabouts } = campStageOf(warbandId, scene, library);
    const { band: crowd, models } = stage;
    const drawn = new DrawnBand(library);
    const band = Array.from({ length: BAND }, (_, index) => fighter(`f${index}`, { recruitId: recruits[index % recruits.length]!.id, leader: index === 0, recovering: index > 0 && index <= HURT }));
    const solids = new Map<string, Solid>();
    const thingNamed = (name: string): Present => {
      const body = solids.get(name) ?? solidOf(surfaceOf(models.meshesOf(name) ?? []));
      solids.set(name, body);
      return { name, body };
    };
    const overlaps = new Overlaps();
    const tooNear = new Set<string>();
    for (const level of LEVELS) {
      const buildings = improvements.map(({ id, levels }) => building(id, Math.min(level, levels.length)));
      stage.build(buildings);
      const settled = async () => {
        stage.settle({ buildings, band, dead: [], lastBattle: YET_TO_FIGHT, missions: [], selected: null }, false);
        await expect.poll(() => {
          stage.update(0, ASPECT, true);
          const cast = shown.mock.lastCall![0];
          const walkers = cast.filter(({ id }) => whereabouts.rounds.has(id));
          return walkers.every(({ figure }) => crowd.hasReady(figure, [STROLL.stands.clip, STROLL.walk])) && !stage.loading && crowd.poses.length === cast.length;
        }).toBe(true);
      };
      await settled();
      const things = models.names.map(thingNamed);
      await atEachStop(whereabouts, settled, async (stop, isLookedAt) => {
        const cast = shown.mock.lastCall![0];
        await drawn.load(crowd.poses.flatMap(({ held }) => held));
        const others = drawn.now(crowd).map((one, index) => present(cast[index]!.id, one));
        // Whoever strikes or stirs something has to stand over it, and whoever goes down there steps back from it first.
        const come = cast.filter(({ id, pose }) => whereabouts.rounds.has(id) && isLookedAt(id) && !TOOL_AT_WORK.has(pose.clip) && !isLow(pose));
        const inPlace = (pose: Pose, turned: number) => {
          crowd.show(come.map((one) => ({ ...one, turn: one.turn + turned, pose, flows: false })));
          crowd.update(0);
          return drawn.now(crowd).map((one, index) => present(come[index]!.id, one));
        };
        WALKS.forEach((pose, step) => {
          overlaps.look(`level ${level}, place ${stop}`, inPlace(pose, 0), things);
          // People are kept clear of altogether, as whoever goes on from there turns round right beside them.
          for (const { name, body } of inPlace(pose, (step * 360) / WALKS.length)) {
            for (const other of others) if (other.name !== name && shared(body, other.body) > 0) tooNear.add(`${name} to ${other.name} at level ${level}, place ${stop}`);
          }
        });
      });
    }
    expect(overlaps.all).toEqual([]);
    expect([...tooNear]).toEqual([]);
  });
});
