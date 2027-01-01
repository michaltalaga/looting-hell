import { describe, expect, it, onTestFinished } from "vitest";
import { isLow, isLying } from "../../../src/presentation/camp/onFoot/upAndDown";
import type { CastMember } from "../../../src/presentation/camp/people/cast";
import { POSES } from "../../../src/presentation/camp/road/poses";
import { bandOf, buildingsAt, fighter } from "../presentation/camp/campFixtures";
import { butForHandsAndFeet } from "../support/aloft";
import { handsIn, TOOL_AT_WORK } from "../support/atWork";
import { PLAYED_CAMPS } from "../support/campPlaces";
import { atEachStop, campStageOf } from "../support/campStages";
import type { Present } from "../support/overlaps";
import { Overlaps, present } from "../support/overlaps";
import { isStowed, sceneCamp } from "../support/sceneCamp";
import { sceneOfModels } from "../support/sceneOfModels";
import type { Solid } from "../support/solids";
import { DrawnBand, solidOf, surfaceOf } from "../support/solids";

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

const clipIn = (name: string) => /\((.*)\)$/.exec(name)?.[1] ?? "";
/** Whoever beats iron holds the piece on their anvil. */
const holdsTheirWork = (one: string, other: string) => other === `work ${one.split(" ")[0]}` || handsIn(clipIn(one));
/** Only who looks after the wounded touches them. */
const isTending = (one: string, other: string) => [one, other].some((who) => who.endsWith(`(${POSES.tend.clip})`)) && [one, other].some((who) => who.endsWith(`(${POSES.lie.clip})`));

describe("nobody in their place in the camp stands in anybody else, nor in a thing", () => {
  it.each(PLAYED_CAMPS)("$id, with its buildings at every level and its cemetery filling up, $where", async ({ id: warbandId, recruits, grown }) => {
    const models = sceneOfModels(onTestFinished);
    const { stage, improvements, whereabouts, cast, things: thingsNow, drawn: everybodyDrawn } = campStageOf(warbandId, models, { grown });
    const inHand = new DrawnBand(models.library);
    const solids = new Map<string, Solid>();
    const thingsThere = (): readonly Present[] => {
      const now = thingsNow();
      return stage.models.names.map((name) => {
        const body = solids.get(name) ?? solidOf(surfaceOf(now.get(name) ?? []));
        if (!GROWS_IN_NUMBER.test(name) && !isStowed(name)) solids.set(name, body);
        return { name, body };
      });
    };
    const band = bandOf(recruits, BAND, HURT);
    const overlaps = new Overlaps();
    for (const { level, dead } of CAMPS) {
      const buildings = buildingsAt(improvements, level);
      stage.build(buildings);
      const camp = sceneCamp({ buildings, band, dead: Array.from({ length: dead }, (_, index) => fighter(`d${index}`, { recruitId: recruits[0]!.id })) });
      const settled = async () => {
        stage.settle(camp, false);
        stage.bury();
        await everybodyDrawn();
      };
      await settled();
      const things = thingsThere();
      // What they were brought stands beside everything else.
      const { stowed = [], others = [] } = Object.groupBy(things, ({ name }) => (isStowed(name) ? "stowed" : "others"));
      expect(stowed.length).toBeGreaterThan(0);
      overlaps.look(`level ${level}`, stowed, others);
      const everybody = new Map<string, Present & Pick<CastMember, "pose">>();
      await atEachStop(whereabouts, settled, async (stop, isLookedAt) => {
        await inHand.load(stage.band.poses.flatMap(({ held }) => held.map(({ part }) => part)));
        for (let look = 0; look < LOOKS; look += 1) {
          const [ids, poses] = [cast().map(({ id }) => id), stage.band.poses];
          const there = ids.filter(isLookedAt);
          inHand.now({ poses: poses.filter((_, index) => isLookedAt(ids[index]!)) }).forEach((drawn, index) => {
            const one = cast()[ids.indexOf(there[index]!)]!;
            everybody.set(one.id, { pose: one.pose, ...butForHandsAndFeet(present(`${one.id} (${one.pose.clip})`, drawn), one, stage.band) });
          });
          const people = there.map((id) => everybody.get(id)!);
          overlaps.look(`level ${level}, stop ${stop}`, people, [...everybody].filter(([id]) => !isLookedAt(id)).map(([, other]) => other), isTending);
          // Whoever sits or lies does so on something, and whoever is up in a thing has its floor under their soles (sitsHighUpInThings.test.ts).
          const onTheirFeet = people.filter(({ pose }) => !isLow(pose) && !isLying(pose) && !pose.raised);
          overlaps.look(`level ${level}, stop ${stop}`, onTheirFeet.map(({ held, ...person }) => (TOOL_AT_WORK.has(person.pose.clip) || !held ? person : { ...person, held })), things, holdsTheirWork);
          stage.update(APART, ASPECT, true);
        }
      });
    }
    expect(overlaps.all).toEqual([]);
  });
});
