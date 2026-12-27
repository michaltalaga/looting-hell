import { expect, it } from "vitest";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { GO_FAR, watchedCamp } from "../support/watchedCamp";

/** The buildings of the warbands' camps are at these levels, so that more than one is walked round; `LEVEL=3` has others looked at, which is worth it after a change to a place or a building. */
const LEVELS = process.env["LEVEL"] ? [Number(process.env["LEVEL"])] : [1, 2];
/** So many are hurt, so there are beds to go to. */
const HURT = 2;
/** Everybody goes on to their next place so many times: by then the bonesetter, who sees to a bed between any two others, has been to all of them. */
const TIMES = 9;

it.each(LOOTING_HELL.warbandTypes.map((warband, index) => ({ warband, id: warband.id, level: LEVELS[index % LEVELS.length]! })))("everybody in the camp of $id goes round all the places they see to, its buildings at level $level, and through nobody and nothing", { timeout: 200_000 }, async ({ warband, level }) => {
  const { campWith, goOnTo, goRound, overlaps, slides } = watchedCamp(warband);
  await goOnTo("at first", campWith(HURT, level), false);
  await goRound("on their round", campWith(HURT, level), TIMES);
  expect(overlaps.all).toEqual([]);
  expect(slides.all).toEqual([]);
  expect(slides.metres).toBeGreaterThan(GO_FAR);
});
