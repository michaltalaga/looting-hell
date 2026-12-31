import { expect, it } from "vitest";
import { PLAYED_WARBANDS, playedWarband } from "../support/warbands";
import { GO_FAR, watchedCamp } from "../support/watchedCamp";

/** The buildings of the camps are at these levels, turn by turn; `LEVEL=3` has others looked at, which is worth it after a change to a place or a building. */
const LEVELS = process.env["LEVEL"] ? [Number(process.env["LEVEL"])] : [1, 2];
/** Every level is walked round once at least, and in the camp of every warband. */
const CAMPS = Array.from({ length: Math.max(LEVELS.length, PLAYED_WARBANDS.length) }, (_, index) => ({ warband: playedWarband(index), id: playedWarband(index).id, level: LEVELS[index % LEVELS.length]! }));
/** So many are hurt, so there are beds to go to. */
const HURT = 2;
/** Everybody goes on to their next place so many times: by then the bonesetter, who sees to a bed between any two others, has been to all of them. */
const TIMES = 9;

it.each(CAMPS)("everybody in the camp of $id goes round all the places they see to, its buildings at level $level, and through nobody and nothing", { timeout: 300_000 }, async ({ warband, level }) => {
  const { campWith, goOnTo, goRound, overlaps, slides } = watchedCamp(warband);
  await goOnTo("at first", campWith(HURT, level), false);
  await goRound("on their round", campWith(HURT, level), TIMES);
  expect(overlaps.all).toEqual([]);
  expect(slides.all).toEqual([]);
  expect(slides.metres).toBeGreaterThan(GO_FAR);
});
