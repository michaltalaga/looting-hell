import { describe, expect, it } from "vitest";
import { linesApart } from "../../../../../src/presentation/battle/room/lines";
import { APART } from "../../../../../src/presentation/camp/onFoot/stretcher";
import type { Gone, Route } from "../../../../../src/presentation/camp/onFoot/carrying";
import { bedRoom } from "../../../../../src/presentation/camp/onFoot/inTheWay";
import { inTheWayOf } from "../../../../../src/presentation/camp/onFoot/rooms";
import { BEHIND, BY_STRETCHER, fetchedFrom, LIE_IN_SIGHT, startOf, wayHome, wayToBed, wayToGrave } from "../../../../../src/presentation/camp/onFoot/routes";
import type { Start } from "../../../../../src/presentation/camp/onFoot/routes";
import type { Obstacle } from "../../../../../src/presentation/camp/onFoot/wayRound";
import { graveOf } from "../../../../../src/presentation/camp/road/cemetery";
import type { GroundPoint } from "../../../../../src/presentation/camp/road/ground";
import { apart } from "../../../../../src/presentation/camp/onFoot/wayRound";
import { BRIDGE, inStream, layRoad } from "../../../../../src/presentation/camp/road/roadPlan";

const PLAN = layRoad([]);
const BED = { x: -8, z: 0, turn: 28 };
/** A stretcher and a body are so wide to either side, in metres. */
const WIDE = { litter: 0.32, body: 0.25 } as const;
const somebodyAt = (at: GroundPoint): Obstacle => ({ from: at, to: at, clear: WIDE.litter + WIDE.body });

/** How near the middle of a stretcher comes to a thing's line on its way. */
function nearest({ way }: Route, obstacle: Obstacle): number {
  const chords = Array.from({ length: Math.floor(way.long / 0.1) }, (_, step) => step * 0.1).filter((along) => along > APART);
  return Math.min(...chords.map((along) => linesApart({ from: way.at(along), to: way.at(way.behind(along, APART)) }, obstacle)));
}

describe("the way home of those who can walk", () => {
  const SEAT = { x: 4, z: -5 };
  const FILES = [0, 1, 2, 3].map((nth) => wayHome(PLAN, nth));

  it("begins at the gate of Hell, where the stretchers set off too, and leads over the bridge without a foot in the stream", () => {
    for (const { start, past } of FILES) {
      expect(apart(start, startOf(PLAN).rear)).toBeLessThan(1);
      const places = [start, ...past(start, SEAT)];
      expect(places.at(-1)!.z).toBeLessThan(PLAN.bridge.z - BRIDGE.long / 2);
      const wet = places.filter((place) => inStream(place) > 0);
      expect(wet.every(({ x }) => Math.abs(x - PLAN.bridge.x) < BRIDGE.half - BRIDGE.wall - 0.3)).toBe(true);
    }
  });

  it("has the leader in the middle of the road and the others beside each other behind them", () => {
    const places = FILES.map(({ start, past }) => past(start, SEAT)[10]!);
    const [leader, one, other, next] = places as [GroundPoint, GroundPoint, GroundPoint, GroundPoint];
    expect(apart(one, other)).toBeGreaterThan(1);
    expect(apart(leader, { x: (one.x + other.x) / 2, z: (one.z + other.z) / 2 })).toBeLessThan(0.1);
    expect(apart(next, one)).toBeLessThan(0.01);
  });

  it("goes on from wherever they are on it, and leaves the road beside where they are bound", () => {
    const [{ start, past }] = FILES as [(typeof FILES)[number]];
    const [halfway, further] = [past(start, SEAT)[15]!, past(start, SEAT)[17]!];
    expect(past(halfway, SEAT).length).toBeLessThan(past(start, SEAT).length - 14);
    expect(past(halfway, SEAT)[0]!.z).toBeLessThan(halfway.z);
    expect(past(halfway, SEAT)[0]!.z).toBeGreaterThan(further.z);
    const byTheRoad = { x: halfway.x + 6, z: halfway.z };
    expect(past(start, byTheRoad).at(-1)!.z).toBeGreaterThan(halfway.z - 3);
    expect(past(past(start, SEAT).at(-1)!, SEAT)).toEqual([]);
  });
});

describe("where the fallen lie at the gate of Hell until they are fetched", () => {
  const STARTS = Array.from({ length: LIE_IN_SIGHT }, (_, nth) => fetchedFrom(PLAN, nth));
  const lineOf = ({ front, rear }: Start): Obstacle => ({ from: rear, to: front, clear: 0 });

  it("is level ground, out of the way of those who walk down the road", () => {
    for (const { front, rear } of STARTS) {
      expect(PLAN.heightAt(front)).toBeCloseTo(PLAN.heightAt(rear), 3);
      const walkers = [0, 1, 2].flatMap((nth) => wayHome(PLAN, nth).past(startOf(PLAN).rear, { x: 0, z: 50 }));
      expect(Math.min(...walkers.map((place) => linesApart({ from: place, to: place }, lineOf({ front, rear, isOnGround: true }))))).toBeGreaterThan(WIDE.litter + 2 * WIDE.body);
    }
  });

  it("lets each go down the road without touching any who lie there longer", () => {
    for (const [nth, start] of STARTS.entries()) {
      const route = wayToBed(PLAN, BED, [], null, { start });
      expect(apart(route.way.at(route.from), start.front)).toBeLessThan(0.05);
      expect(route.takesUp).toBe(true);
      for (const other of STARTS.slice(nth + 1)) expect(nearest(route, lineOf(other))).toBeGreaterThan(2 * WIDE.litter);
    }
  });
});

describe("the way of a stretcher", () => {
  it("goes round people so far that nobody is touched where it cuts its bends", () => {
    // People who sit by the straight way to the bed, now on this side of it and now on that.
    for (const [x, z] of [[-4, 3.4], [-4.6, 2.2], [-5.1, 2.6], [-3, 4.6]] as const) {
      const somebody = somebodyAt({ x, z });
      const route = wayToBed(PLAN, BED, [somebody], null);
      expect(nearest(route, somebody)).toBeGreaterThan(WIDE.litter + WIDE.body);
    }
  });

  it("is no detour through the whole camp where there is little room", () => {
    const free = wayToBed(PLAN, BED, [], null).way.long;
    const row = Array.from({ length: 9 }, (_, index) => somebodyAt({ x: -10 + index * 1.7, z: 3.6 }));
    expect(wayToBed(PLAN, BED, row, null).way.long).toBeLessThan(free + 6);
  });

  it("never doubles back so sharply before a bed that the one behind is flung round", () => {
    const STEP = 0.2;
    // Somebody beside the bed's foot, so that one comes round them, or two who leave no way without a sharp bend.
    const PEOPLE = [[{ x: -7, z: -3 }], [{ x: -6, z: -3 }], [{ x: -3, z: 1 }], [{ x: -3, z: 2 }], [{ x: -6.1, z: -6.9 }, { x: -6.2, z: -2.2 }], [{ x: -7.4, z: 0.1 }, { x: -5.2, z: -0.9 }]];
    for (const people of PEOPLE) {
      const { way } = wayToBed(PLAN, BED, people.map(somebodyAt), null);
      const behind = Array.from({ length: Math.floor((way.long - APART) / STEP) }, (_, step) => way.at(way.behind(APART + step * STEP, APART)));
      const paces = behind.slice(1).map((at, before) => apart(at, behind[before]!) / STEP);
      expect(Math.max(...paces)).toBeLessThan(4.5);
    }
  });

  it("ends lengthwise over the bed, coming from its foot", () => {
    const { way, waitsAt } = wayToBed(PLAN, BED, inTheWayOf(BY_STRETCHER, bedRoom({ ...BED, x: -9.5 })), null);
    expect(way.at(way.long).turn).toBeCloseTo(BED.turn - 180, 0);
    expect(waitsAt).toBeNull();
  });

  const WAYS = {
    "a bed": (inTheWay: readonly Obstacle[], gone?: Gone) => wayToBed(PLAN, BED, inTheWay, null, { gone }),
    "a grave": (inTheWay: readonly Obstacle[], gone?: Gone) => wayToGrave(PLAN, graveOf(5), inTheWay, 0, { gone }),
  };

  it("through the cemetery's gate stays as it is, whatever stands there: there is no other", () => {
    const { way, waitsAt } = WAYS["a grave"]([]);
    expect(WAYS["a grave"]([somebodyAt(way.at(waitsAt! + 1))], { way, along: waitsAt! - 0.5 }).way).toBe(way);
  });

  it.each(["a bed", "a grave"] as const)("to %s turns off from where they have stopped, round what has come to stand on it, and is kept while nothing has", (to) => {
    const wayBy = WAYS[to];
    const { way, waitsAt } = wayBy([]);
    const along = (waitsAt ?? way.long) - 12;
    expect(wayBy([somebodyAt({ x: 40, z: 0 })], { way, along }).way).toBe(way);
    const somebody = somebodyAt(way.at(along + 5));
    const other = wayBy([somebody], { way, along });
    expect(nearest(other, somebody)).toBeGreaterThan(WIDE.litter + WIDE.body);
    expect(nearest({ ...other, way }, somebody)).toBeLessThan(0.1);
    for (const back of [0, 1, APART, 20]) expect(apart(other.way.at(along - back), way.at(along - back))).toBeLessThan(0.01);
    expect(apart(other.way.at(other.way.long), way.at(way.long))).toBeLessThan(0.01);
  });

  const WAITING = Array.from({ length: LIE_IN_SIGHT - 1 }, (_, others) => others);
  describe.each([
    ["a bed", (others: number) => wayToBed(PLAN, BED, [], others)],
    ["a grave", (others: number) => wayToGrave(PLAN, graveOf(5), [], others)],
  ])("to %s where others wait already", (_, wayBehind) => {
    it("has whoever comes later wait further back, clear of those before them", () => {
      const waits = WAITING.map((others) => wayBehind(others).waitsAt!);
      for (const [index, far] of waits.slice(1).entries()) expect(waits[index]! - far).toBeGreaterThan(BEHIND - 0.01);
      expect(waits.at(-1)).toBeGreaterThan(APART);
    });

    it("has nobody wait on the bridge, or right before it, as others are to get over it meanwhile", () => {
      const ends = PLAN.bridge.z + BRIDGE.long / 2;
      const lines = WAITING.map((others) => {
        const { way, waitsAt } = wayBehind(others);
        return [way.at(waitsAt!), way.at(way.behind(waitsAt!, APART))];
      });
      expect(lines.some((line) => line.every(({ z }) => z > ends))).toBe(true);
      for (const line of lines) expect(line.every(({ z }) => z > ends + 1) || line.every(({ z }) => z < PLAN.bridge.z - BRIDGE.long / 2 - 1)).toBe(true);
    });
  });
});
