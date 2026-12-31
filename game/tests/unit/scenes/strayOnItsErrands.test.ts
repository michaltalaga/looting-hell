import { expect, it } from "vitest";
import { fighter } from "../presentation/camp/campFixtures";
import { DEAD, FINDS_ELSEWHERE, findsRobbedAt } from "../support/strayFinds";
import { playedWarband } from "../support/warbands";
import { watchedCamp } from "../support/watchedCamp";

const STRAY = "stray";
/** Its first two places while there is something to be had: where that is, and where it takes it. */
const [AFTER_IT, HOME_WITH_IT] = [0, 1];

/** All there is to be had is further from its den than this, in metres. */
const FAR_FROM_HOME = 2;
/** Nobody has their place so near to a grave it digs at, in metres. */
const ALONE = 2;

/** `LEVEL=3` has other buildings robbed, which is worth it after a change to one. */
const CAMPS = [
  ...(process.env["LEVEL"] ? [Number(process.env["LEVEL"])] : [1, 2]).map((level) => ({ where: `the buildings at level ${level}`, level, from: findsRobbedAt(level) })),
  { where: "the cemetery, Hell and the long table", level: 1, from: FINDS_ELSEWHERE },
];

/** Each thing comes to lie in another place by its den with another of these: `ORDER=1`, 2 and so on are worth trying after a change to the den, or to one of the things. */
const ORDER = Number(process.env["ORDER"] ?? 0);

it.each(CAMPS)("the stray gets something from $where and carries it home, through nobody and nothing", { timeout: 300_000 }, async ({ level, from: finds }) => {
  const from = [...finds.slice(ORDER % finds.length), ...finds.slice(0, ORDER % finds.length)];
  const { stage, whereabouts, campWith, goOnTo, goOnUntil, overlaps, slides } = watchedCamp(playedWarband(0));
  // He fetches but one thing after a battle, unless an admin has just switched on another.
  const campAfter = (count: number) => campWith(1, level, undefined, { finds: from.map((find, index) => ({ ...find, isWanted: index < count })), dead: [fighter(DEAD)] });
  const where = () => stage.places.find(({ id }) => id === STRAY)!.ground;
  const beside = () => stage.places.filter(({ id, ground }) => id !== STRAY && Math.hypot(ground.x - where().x, ground.z - where().z) < ALONE).map(({ id }) => id);
  const lying = () => stage.residents.thieving.seen.map(({ find }) => find.id);
  await goOnTo("at first", campAfter(0), false);
  const places = stage.bearers.with("hoards");
  const { at: den } = places.at(-1)!;
  for (const [index, { id, whose }] of from.entries()) {
    const camp = campAfter(index + 1);
    stage.settle(camp, true);
    whereabouts.rounds.set(STRAY, AFTER_IT);
    await goOnTo(`going for the ${id}`, camp, true);
    expect(Math.hypot(where().x - den.x, where().z - den.z)).toBeGreaterThan(FAR_FROM_HOME);
    if (whose) expect(beside(), "whoever looks after the graves is elsewhere").toEqual([]);
    whereabouts.rounds.set(STRAY, HOME_WITH_IT);
    stage.settle(camp, true);
    await goOnUntil(`bringing the ${id}`, () => lying().includes(id));
    stage.settle(camp, true);
    // It stays lying at that until it goes on by itself.
    const lies = where();
    await goOnUntil(`lying at the ${id}`, () => !stage.walkers.some((walker) => walker.id === STRAY));
    expect(Math.hypot(where().x - lies.x, where().z - lies.z)).toBeLessThan(0.1);
  }
  expect(lying(), "the oldest made room for the others").toEqual(from.map(({ id }) => id).slice(-places.length));
  expect(overlaps.all).toEqual([]);
  expect(slides.all).toEqual([]);
});
