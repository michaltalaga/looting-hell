import { readFileSync } from "node:fs";
import { join } from "node:path";
import { NullEngine, Scene } from "@babylonjs/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ModelLibrary } from "../../../src/presentation/battle/babylon/modelLibrary";
import { CampBand } from "../../../src/presentation/camp/babylon/campBand";
import { isLow, isLying } from "../../../src/presentation/camp/onFoot/upAndDown";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { building, fighter, YET_TO_FIGHT } from "../presentation/camp/campFixtures";
import { campStageOf } from "../support/campStages";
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

/** What these hold comes down on what they work at. */
const STRIKES: ReadonlySet<string> = new Set(["attack", "hammer"]);
/** Whoever beats iron holds the piece on their anvil. */
const holdsTheirWork = (one: string, other: string) => other === `work ${one.split(" ")[0]}`;
/** Only who looks after the wounded touches them. */
const isTending = (one: string, other: string) => [one, other].some((who) => who.endsWith("(tend)")) && [one, other].some((who) => who.endsWith("(lie)"));

describe("nobody in their place in the camp stands in anybody else, nor in a thing", () => {
  it.each(LOOTING_HELL.warbandTypes)("$id, with its buildings at every level and its cemetery filling up", { timeout: 120_000 }, async ({ id: warbandId, recruits }) => {
    const shown = vi.spyOn(CampBand.prototype, "show");
    const { stage, look: campLook, improvements } = campStageOf(warbandId, scene, library);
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
      stage.settle({ buildings, band, dead: Array.from({ length: dead }, (_, index) => fighter(`d${index}`, { recruitId: recruits[0]!.id })), lastBattle: YET_TO_FIGHT, missions: [], selected: null }, false);
      stage.bury(campLook);
      const cast = () => shown.mock.lastCall![0];
      await expect.poll(() => {
        stage.update(0, ASPECT, true);
        return !stage.loading && stage.band.poses.length === cast().length;
      }).toBe(true);
      await inHand.load(stage.band.poses.flatMap(({ held }) => held));
      const things = thingsThere();
      for (let look = 0; look < LOOKS; look += 1) {
        const people = inHand.now(stage.band).map((drawn, index) => ({ pose: cast()[index]!.pose, ...present(`${cast()[index]!.id} (${cast()[index]!.pose.clip})`, drawn) }));
        overlaps.look(`level ${level}`, people, [], isTending);
        // Whoever sits or lies does so on something.
        const onTheirFeet = people.filter(({ pose }) => !isLow(pose) && !isLying(pose));
        overlaps.look(`level ${level}`, onTheirFeet.map(({ held, ...person }) => (STRIKES.has(person.pose.clip) || !held ? person : { ...person, held })), things, holdsTheirWork);
        stage.update(APART, ASPECT, true);
      }
    }
    expect(overlaps.all).toEqual([]);
  });
});
