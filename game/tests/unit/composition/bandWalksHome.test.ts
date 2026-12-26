import { expect, it } from "vitest";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { BAND, GO_FAR, HURT, watchedCamp } from "../support/watchedCamp";

it.each(LOOTING_HELL.warbandTypes)("nobody of $id goes through anybody or anything, or slides over the ground, on the way home from a battle that all but one went to", { timeout: 200_000 }, async (warband) => {
  const { campWith, goOnTo, overlaps, slides } = watchedCamp(warband);
  await goOnTo("at first", campWith(HURT, 1), false);
  const [, ...went] = Array.from({ length: BAND }, (_, index) => `f${index}`).toReversed();
  await goOnTo("home from a battle", campWith(HURT, 1, { number: 1, team: went }), false);
  expect(overlaps.all).toEqual([]);
  expect(slides.all).toEqual([]);
  expect(slides.metres).toBeGreaterThan(GO_FAR);
});
