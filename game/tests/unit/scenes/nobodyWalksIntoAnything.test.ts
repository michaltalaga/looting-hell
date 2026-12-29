import { expect, it } from "vitest";
import { PLAYED_WARBANDS } from "../support/warbands";
import { GO_FAR, HURT, watchedCamp } from "../support/watchedCamp";

it.each(PLAYED_WARBANDS)("nobody in the camp of $id goes through anybody or anything, slides over the ground, or marches in step with anybody, as some are hurt, buildings go up whose keepers come in, and the hurt get well", { timeout: 200_000 }, async (warband) => {
  const { campWith, goOnTo, overlaps, slides, marching } = watchedCamp(warband);
  await goOnTo("at first", campWith(0, 0), false);
  await goOnTo("some are hurt", campWith(HURT, 0), true);
  await goOnTo("buildings go up", campWith(HURT, 1), true);
  await goOnTo("all are well", campWith(0, 1), true);
  expect(overlaps.all).toEqual([]);
  expect(slides.all).toEqual([]);
  expect(slides.metres).toBeGreaterThan(GO_FAR);
  expect(marching.all).toEqual([]);
});
