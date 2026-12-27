import { readFileSync } from "node:fs";
import { join } from "node:path";
import { NullEngine, Scene } from "@babylonjs/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ModelLibrary } from "../../../src/presentation/battle/babylon/modelLibrary";
import { CampBand } from "../../../src/presentation/camp/babylon/campBand";
import type { CastMember } from "../../../src/presentation/camp/babylon/campBand";
import { isLow, isLying } from "../../../src/presentation/camp/onFoot/upAndDown";
import { POSES } from "../../../src/presentation/camp/road/poses";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { building, fighter, YET_TO_FIGHT } from "../presentation/camp/campFixtures";
import { handsIn, TOOL_AT_WORK } from "../support/atWork";
import { atEachStop, campStageOf } from "../support/campStages";
import type { Present } from "../support/overlaps";
import { Overlaps, present } from "../support/overlaps";
import type { Solid } from "../support/solids";
import { DrawnBand, solidOf, surfaceOf } from "../support/solids";

const PUBLIC = join(import.meta.dirname, "../../../public");
const readModel = (url: string) => Promise.resolve(new Uint8Array(readFileSync(join(PUBLIC, url))));
/** More than a gathering has seats for, so that somebody is in every place there is, and so many of them hurt. */
const BAND = 30;
const HURT = 4;
/** What a camp is looked at with: the level of its buildings, where one that doesn't go as high stands at its highest, and how many lie in its cemetery. */
const CAMPS = [{ level: 0, dead: 0 }, { level: 1, dead: 1 }, { level: 2, dead: 30 }, { level: 3, dead: 85 }];
/** The names of what there is more of the more people have died. */
const GROWS_IN_NUMBER = /^cemetery/;
/** People move a little as they stand: they are looked at so many times, so long apart, in seconds. */
const LOOKS = 3;
const APART = 1.3;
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

const clipIn = (name: string) => /\((.*)\)$/.exec(name)?.[1] ?? "";
/** Whoever beats iron holds the piece on their anvil. */
const holdsTheirWork = (one: string, other: string) => other === `work ${one.split(" ")[0]}` || handsIn(clipIn(one));
/** Only who looks after the wounded touches them. */
const isTending = (one: string, other: string) => [one, other].some((who) => who.endsWith(`(${POSES.tend.clip})`)) && [one, other].some((who) => who.endsWith(`(${POSES.lie.clip})`));

describe("nobody in their place in the camp stands in anybody else, nor in a thing", () => {
  it.each(LOOTING_HELL.warbandTypes)("$id, with its buildings at every level and its cemetery filling up", async ({ id: warbandId, recruits }) => {
    const shown = vi.spyOn(CampBand.prototype, "show");
    const { stage, look: campLook, improvements, whereabouts } = campStageOf(warbandId, scene, library);
    const inHand = new DrawnBand(library);
    const solids = new Map<string, Solid>();
    const thingsThere = (): readonly Present[] =>
      stage.models.names.map((name) => {
        const body = solids.get(name) ?? solidOf(surfaceOf(stage.models.meshesOf(name) ?? []));
        if (!GROWS_IN_NUMBER.test(name)) solids.set(name, body);
        return { name, body };
      });
    const band = Array.from({ length: BAND }, (_, index) => fighter(`f${index}`, { recruitId: recruits[index % recruits.length]!.id, leader: index === 0, recovering: index > 0 && index <= HURT }));
    const overlaps = new Overlaps();
    for (const { level, dead } of CAMPS) {
      const buildings = improvements.map(({ id, levels }) => building(id, Math.min(level, levels.length)));
      stage.build(buildings);
      const camp = { buildings, band, dead: Array.from({ length: dead }, (_, index) => fighter(`d${index}`, { recruitId: recruits[0]!.id })), lastBattle: YET_TO_FIGHT, missions: [], selected: null };
      const cast = () => shown.mock.lastCall![0];
      const settled = async () => {
        stage.settle(camp, false);
        stage.bury(campLook);
        await expect.poll(() => {
          stage.update(0, ASPECT, true);
          return !stage.loading && stage.band.poses.length === cast().length;
        }).toBe(true);
      };
      await settled();
      const things = thingsThere();
      const everybody = new Map<string, Present & Pick<CastMember, "pose">>();
      await atEachStop(whereabouts, settled, async (stop, isLookedAt) => {
        await inHand.load(stage.band.poses.flatMap(({ held }) => held));
        for (let look = 0; look < LOOKS; look += 1) {
          const [ids, poses] = [cast().map(({ id }) => id), stage.band.poses];
          const there = ids.filter(isLookedAt);
          inHand.now({ poses: poses.filter((_, index) => isLookedAt(ids[index]!)) }).forEach((drawn, index) => {
            const { pose } = cast()[ids.indexOf(there[index]!)]!;
            everybody.set(there[index]!, { pose, ...present(`${there[index]} (${pose.clip})`, drawn) });
          });
          const people = there.map((id) => everybody.get(id)!);
          overlaps.look(`level ${level}, stop ${stop}`, people, [...everybody].filter(([id]) => !isLookedAt(id)).map(([, other]) => other), isTending);
          // Whoever sits or lies does so on something.
          const onTheirFeet = people.filter(({ pose }) => !isLow(pose) && !isLying(pose));
          overlaps.look(`level ${level}, stop ${stop}`, onTheirFeet.map(({ held, ...person }) => (TOOL_AT_WORK.has(person.pose.clip) || !held ? person : { ...person, held })), things, holdsTheirWork);
          stage.update(APART, ASPECT, true);
        }
      });
    }
    expect(overlaps.all).toEqual([]);
  });
});
