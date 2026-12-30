import { describe, expect, it } from "vitest";
import { roundRoom } from "../../../../../src/presentation/battle/room/room";
import type { Room } from "../../../../../src/presentation/battle/room/room";
import { Goings } from "../../../../../src/presentation/camp/onFoot/goings";
import { Rounds } from "../../../../../src/presentation/camp/onFoot/rounds";
import { apart } from "../../../../../src/presentation/camp/onFoot/wayRound";
import type { Placement } from "../../../../../src/presentation/camp/road/arrangeBand";
import type { Stop } from "../../../../../src/presentation/camp/road/gathering";
import { glideAlong } from "../../../../../src/presentation/figures/footwork";

const LOOK = 0.1;
/** Longer than anybody stays at a place and takes to get to the next, in seconds. */
const LONG = 60;
const COMES_IN = { x: 0, z: -20 };
const SLIM = roundRoom(0.22, 1.8);

const radians = (turn: number) => ((180 - turn) * Math.PI) / 180;
const stop = (x: number, z: number, doing: Stop["doing"] = "stand"): Stop => ({ x, z, turn: 0, doing });
/** Somebody whose places are in a row away from the viewer. */
const goesRound = (id: string, x: number, places = 3): Placement => ({ id, ...stop(x, 0), round: Array.from({ length: places - 1 }, (_, index) => stop(x, (index + 1) * 4, "talk")) });

/** Some people in a camp who go round their places, as they are when it opens. */
function camp(people: readonly Placement[], { at = new Map<string, number>(), chance = 0, isKept = (_id: string): boolean => false, isBandExpected = (): boolean => false, standsForNow = (): readonly Room[] => [] } = {}) {
  const goings = new Goings({
    walker: (_id, from, way, { gait: { rounds }, turn, past }) => [glideAlong({ x: from.x, z: from.z, heading: radians(from.turn) }, way, { rounds, heading: radians(turn), past })],
    hasReady: () => true,
    rooms: () => SLIM,
    things: standsForNow,
    standsForNow,
  });
  const rounds = new Rounds(goings, at, chance, isKept, isBandExpected);
  const settle = (now: readonly Placement[], comesIn: typeof COMES_IN | null = COMES_IN) => goings.settle(rounds.settle({ fighters: [], villagers: now, beds: [] }), comesIn);
  settle(people, null);
  /** Lets time pass, and says who was on their way at each look. */
  const pass = (seconds: number, spokenTo: string | null = null) =>
    Array.from({ length: Math.round(seconds / LOOK) }, () => {
      rounds.pass(LOOK, spokenTo);
      goings.pass(LOOK);
      return people.map(({ id }) => id).filter((id) => goings.isOnTheMove(id));
    });
  /** At which of their places somebody is; none while they are between two. */
  const placeOf = (id: string) => {
    const { round = [], whenAsked = [], ...first } = people.find((person) => person.id === id)!;
    return goings.isInPlace(id) ? [first, ...round, ...whenAsked].findIndex((place) => apart(place, goings.stanceOf(id)!) < 0.2) : -1;
  };
  /** The places somebody comes to in so many seconds, one after another. */
  const visits = (id: string, seconds: number) => Array.from({ length: Math.round(seconds) }, () => (pass(1), placeOf(id))).filter((place, index, all) => place >= 0 && place !== all.slice(0, index).findLast((before) => before >= 0));
  return { goings, at, rounds, settle, pass, placeOf, visits };
}

describe("going round the places somebody has to see to", () => {
  it("goes from one place to the next, does there what is done there, and begins anew after the last", () => {
    const { visits, goings, placeOf } = camp([goesRound("a", 0)]);
    expect(placeOf("a")).toBe(0);
    expect(visits("a", 5 * LONG).slice(0, 5)).toEqual([0, 1, 2, 0, 1]);
    expect(goings.stanceOf("a")!.pose.clip).toBe(placeOf("a") === 0 ? "idle" : "talk");
  });

  it("stays a good while at each, never all for as long, nor somebody as long each time", () => {
    const people = [goesRound("a", 0), goesRound("b", 5)];
    const { pass, placeOf } = camp(people);
    const stays = people.map(({ id }) => ({ id, lengths: [] as number[], since: Number.NaN, was: 0 }));
    for (let second = 0; second < 6 * LONG; second += 1) {
      pass(1);
      for (const stay of stays) {
        const now = placeOf(stay.id);
        if (now === stay.was) continue;
        if (now < 0 && !Number.isNaN(stay.since)) stay.lengths.push(second - stay.since);
        if (now >= 0) stay.since = second;
        stay.was = now;
      }
    }
    const lengths = stays.flatMap((stay) => stay.lengths);
    expect(lengths.length).toBeGreaterThan(8);
    expect(Math.min(...lengths)).toBeGreaterThan(10);
    expect(new Set(lengths).size).toBeGreaterThan(5);
  });

  it("has only a few be on their way at once, and nobody who has nowhere else to go", () => {
    const { pass, goings } = camp([...Array.from({ length: 9 }, (_, index) => goesRound(`v${index}`, index * 3)), { id: "stays", ...stop(-5, 0) }]);
    const looks = pass(4 * LONG);
    expect(Math.max(...looks.map(({ length }) => length))).toBe(3);
    expect(new Set(looks.flat()).size).toBe(9);
    expect(goings.stanceOf("stays")).toMatchObject({ x: -5, z: 0 });
  });

  it("stays with whoever speaks to them, and goes on once they are left alone", () => {
    const { pass, placeOf } = camp([goesRound("a", 0)]);
    expect(pass(3 * LONG, "a").flat()).toEqual([]);
    expect(placeOf("a")).toBe(0);
    expect(pass(LONG).flat()).toContain("a");
  });

  it("passes over a place where something stands for now, and stays where they are while it stands in all the others, until it is gone", () => {
    const standsAt = (z: number): Room => roundRoom(0.4, 1).map((slice) => ({ ...slice, from: { x: -0.6, z }, to: { x: -0.6, z: z + 1 } }));
    let stands: readonly Room[] = [standsAt(4)];
    const { visits, pass, placeOf } = camp([goesRound("a", 0)], { standsForNow: () => stands });
    expect(visits("a", 4 * LONG).slice(0, 4)).toEqual([0, 2, 0, 2]);
    while (placeOf("a") !== 0) pass(1);
    stands = [standsAt(4), standsAt(8)];
    expect(pass(3 * LONG).flat()).toEqual([]);
    stands = [];
    expect(visits("a", 3 * LONG)).toEqual(expect.arrayContaining([1, 2]));
  });

  it("leaves it for whatever they are called to, and goes back to the place they were at", () => {
    const { pass, placeOf, goings } = camp([goesRound("a", 0)]);
    while (placeOf("a") !== 1) pass(1);
    goings.send("a", { ...stop(9, 9), doing: "bless" });
    pass(2 * LONG);
    expect(goings.stanceOf("a")).toMatchObject({ x: expect.closeTo(9, 1), z: expect.closeTo(9, 1) });
    goings.send("a", null);
    while (!goings.isInPlace("a")) pass(LOOK);
    expect(placeOf("a")).toBe(1);
  });

  it("passes over a place that somebody has been sent to stand by, for as long as they are there", () => {
    const { visits, goings } = camp([goesRound("a", 0), { id: "visitor", ...stop(9, 9) }]);
    goings.send("visitor", { ...stop(0.4, 4), doing: "stand" });
    const meanwhile = visits("a", 4 * LONG);
    expect(meanwhile).toContain(2);
    expect(meanwhile).not.toContain(1);
    goings.send("visitor", null);
    expect(visits("a", 4 * LONG)).toContain(1);
  });

  it("stays where they are while others stand by every other place, but goes to one when asked to", () => {
    const { pass, rounds, goings } = camp([goesRound("a", 0, 2), { id: "visitor", ...stop(9, 9) }]);
    goings.send("visitor", { ...stop(0.4, 4), doing: "stand" });
    expect(pass(4 * LONG).flat()).not.toContain("a");
    rounds.ask("a", "talk");
    expect(pass(LONG).flat()).toContain("a");
  });

  it("goes back to the first place once something more pressing is before them, and stays there until it is over", () => {
    const kept = new Set<string>();
    const { pass, placeOf } = camp([goesRound("a", 0), goesRound("b", 5)], { isKept: (id) => kept.has(id) });
    while (placeOf("a") !== 2) pass(1);
    kept.add("a");
    pass(12);
    expect(placeOf("a")).toBe(0);
    const walked = pass(3 * LONG).flat();
    expect(walked).not.toContain("a");
    expect(walked).toContain("b");
    kept.clear();
    expect(pass(LONG).flat()).toContain("a");
  });

  it("doesn't begin while the band is about to come home, unless asked to go", () => {
    let isExpected = true;
    const { pass, rounds } = camp([goesRound("a", 0), goesRound("b", 5)], { isBandExpected: () => isExpected });
    expect(pass(2 * LONG).flat()).toEqual([]);
    rounds.ask("a", "talk");
    expect(new Set(pass(LONG).flat())).toEqual(new Set(["a"]));
    isExpected = false;
    expect(pass(LONG).flat()).toContain("b");
  });

  it("goes to do a thing at once when asked to, even from somebody who speaks to them, and stays with them there", () => {
    const { rounds, pass, placeOf, goings } = camp([{ ...goesRound("a", 0, 2), round: [stop(0, 4, "talk"), stop(0, 8, "pray"), stop(0, 12, "talk")] }]);
    expect(rounds.thingsToDo("a")).toEqual(["stand", "talk", "pray"]);
    expect(rounds.ask("a", "pray")).toBe(true);
    expect(pass(5, "a").flat()).toContain("a");
    pass(15, "a");
    expect(placeOf("a")).toBe(2);
    expect(pass(2 * LONG, "a").flat()).toEqual([]);
    // Of several places for a thing, it is the next one's turn.
    expect(rounds.ask("a", "talk")).toBe(true);
    pass(20, "a");
    expect(placeOf("a")).toBe(3);
    expect(rounds.ask("a", "drink")).toBe(false);
    expect(goings.stanceOf("a")!.pose.clip).toBe("talk");
  });

  it("does everything in turn when asked to, each thing for a while, and is back where they were in the end", () => {
    const { rounds, visits } = camp([goesRound("a", 0, 4)], { chance: 0.5 });
    rounds.ask("a", "everything");
    expect(visits("a", LONG)).toEqual([1, 2, 3, 0]);
  });

  it("goes to some places only when asked to, and from there on with their round", () => {
    const { rounds, pass, placeOf, visits } = camp([{ ...goesRound("a", 0), whenAsked: [stop(4, 0, "bless")] }, { id: "b", ...stop(8, 0), whenAsked: [stop(8, 4, "bless")] }]);
    expect(visits("a", 4 * LONG)).not.toContain(3);
    for (const id of ["a", "b"]) expect(rounds.ask(id, "bless")).toBe(true);
    pass(13);
    expect(placeOf("a")).toBe(3);
    expect(placeOf("b")).toBe(1);
    expect(visits("a", LONG)).toContain(0);
    expect(placeOf("b")).toBe(0);
  });

  it("can't be asked for anything while something more pressing is before them, which ends what they were asked for", () => {
    const kept = new Set<string>();
    const { rounds, pass, placeOf, goings } = camp([goesRound("a", 0, 4), goesRound("b", 5)], { isKept: (id) => kept.has(id) });
    rounds.ask("a", "everything");
    pass(5);
    kept.add("a");
    pass(2 * LONG);
    expect(placeOf("a")).toBe(0);
    expect(rounds.ask("a", "talk")).toBe(false);
    goings.send("b", { ...stop(9, 9), doing: "bless" });
    expect(rounds.ask("b", "talk")).toBe(false);
    expect(rounds.ask("nobody", "everything")).toBe(false);
  });

  it("goes on from the place they are at when what there is to see to changes, or, if that is gone, from the first", () => {
    const { pass, placeOf, settle, goings } = camp([goesRound("a", 0)]);
    while (placeOf("a") !== 1) pass(1);
    const { round = [], ...first } = goesRound("a", 0);
    settle([{ ...first, round: [stop(3, 3), ...round] }]);
    expect(pass(1).flat()).toEqual([]);
    settle([{ ...first, round: [stop(3, 3)] }]);
    pass(12);
    expect(goings.stanceOf("a")).toMatchObject({ x: expect.closeTo(0, 1), z: expect.closeTo(0, 1) });
  });

  it("is remembered, so that a camp drawn anew has everybody where they were", () => {
    const people = [goesRound("a", 0), goesRound("b", 5)];
    const { pass, placeOf, at } = camp(people);
    while (placeOf("a") !== 2) pass(1);
    expect(camp(people, { at }).placeOf("a")).toBe(2);
  });
});
