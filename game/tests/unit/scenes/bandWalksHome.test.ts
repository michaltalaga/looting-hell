import { expect, it } from "vitest";
import { PLAYED_WARBANDS } from "../support/warbands";
import { GO_FAR, HURT, watchedCamp } from "../support/watchedCamp";

it.each(PLAYED_WARBANDS)("nobody of $id goes through anybody or anything, slides over the ground, or marches in step with anybody, on the way home from a battle that all who were well but one went to", { timeout: 200_000 }, async (warband) => {
  const { campWith, goOnTo, overlaps, slides, marching } = watchedCamp(warband);
  await goOnTo("at first", campWith(HURT, 1), false);
  const [, ...went] = campWith(HURT, 1).band.filter(({ recovering }) => !recovering).map(({ id }) => id).toReversed();
  await goOnTo("home from a battle", campWith(HURT, 1, { id: "b1", team: went, relic: null, haul: null }), false);
  expect(overlaps.all).toEqual([]);
  expect(slides.all).toEqual([]);
  expect(slides.metres).toBeGreaterThan(GO_FAR);
  expect(marching.all).toEqual([]);
  expect(marching.walkedTogether).not.toEqual([]);
});
