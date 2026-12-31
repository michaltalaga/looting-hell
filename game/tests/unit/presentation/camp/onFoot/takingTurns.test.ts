import { describe, expect, it } from "vitest";
import { roundRoom } from "../../../../../src/presentation/battle/room/room";
import type { Trip } from "../../../../../src/presentation/camp/onFoot/takingTurns";
import { firstMeeting, LOOKS, spreadOf, takesAlong, takingTurns, Turns, willMeet, willMeetAny } from "../../../../../src/presentation/camp/onFoot/takingTurns";
import { FOOTINGS_A_SECOND, glideAlong } from "../../../../../src/presentation/figures/footwork";

const RISES = 2;
const CART = roundRoom(0.3, 1.8);
/** Walks straight from one place to another. */
const goes = (id: string, from: readonly [number, number], to: readonly [number, number], rises = 0): Trip => ({ id, rises, there: glideAlong({ x: from[0], z: from[1], heading: 0 }, [{ x: to[0], z: to[1] }], { rounds: 1 }), stays: 0, back: [] });
/** The same with steps as they go: so many rounds of them a second. */
const stepping = (trip: Trip, rounds = 1.2): Trip => ({ ...trip, there: trip.there.map((at, index) => ({ ...at, share: 1, round: ((index / FOOTINGS_A_SECOND) * rounds) % 1 })) });

describe("taking turns on the way", () => {
  it("lets those go at once whose ways don't meet", () => {
    const [first = NaN, second = NaN] = takingTurns([goes("a", [0, 0], [0, 6]), goes("b", [3, 0], [3, 6])]);
    expect(first).toBe(0);
    expect(second).toBeLessThan(0.5);
  });

  it("has nobody set off in step with somebody already on their way, but whoever is alone at once", () => {
    const [first, second] = [stepping(goes("a", [0, 0], [0, 8])), stepping(goes("b", [3, 0], [3, 8]))];
    // By then the first one's round begins anew, just as the second one's would.
    const together = 2 / 1.2;
    const turns = new Turns();
    expect(turns.after(0, first).setsOff).toBe(0);
    const { setsOff } = turns.after(together, second);
    const off = ((setsOff - together) * 1.2) % 1;
    expect(Math.min(off, 1 - off)).toBeGreaterThan(0.1);
    expect(setsOff - together).toBeLessThan(1);
    expect(new Turns().after(together, second).setsOff).toBe(together);
  });

  it("has them out of step to the moment, whenever they set off", () => {
    const [first, second] = [stepping({ ...goes("a", [0, 0], [0, 12]), rises: 0.25 }), stepping(goes("b", [3, 0], [3, 12]))];
    const apartBy = Array.from({ length: 40 }, (_, index) => {
      const turns = new Turns();
      const setsOff = turns.after(0, first).setsOff;
      const off = ((turns.after(1 + index * 0.023, second).setsOff - setsOff) * 1.2) % 1;
      return Math.min(off, 1 - off);
    });
    expect(Math.min(...apartBy)).toBeGreaterThan(0.17);
  });

  it("has two whose steps are nearly as quick keep out of step on the whole of a long way, not only at first", () => {
    const [quicker, slower] = [1.02, 1];
    const turns = new Turns();
    const setsOff = turns.after(0, stepping(goes("a", [0, 0], [0, 30]), slower)).setsOff;
    // A third of a round behind the slower one: out of step for now, but the quicker one would have caught up halfway.
    const from = 1.35;
    const later = turns.after(from, stepping(goes("b", [3, 0], [3, 30]), quicker)).setsOff;
    const seconds = Array.from({ length: 20 }, (_, second) => later + second);
    const alike = seconds.filter((at) => {
      const off = Math.abs((at - setsOff) * slower - (at - later) * quicker) % 1;
      return Math.min(off, 1 - off) < 0.1;
    });
    expect(alike.length).toBeLessThan(seconds.length / 4);
  });

  it("has whoever could only set off at once in step with somebody, or else once something has come by, let that come by first", () => {
    const [first, second] = [stepping(goes("a", [0, 0], [0, 12])), stepping(goes("b", [3, 0], [3, 12]))];
    const together = 2 / 1.2;
    // It stands right where the second one sets off, from just after they would be gone until a second and a half later.
    const comesBy = Array.from({ length: 20 }, (_, look) => (look < 5 ? { x: 9, z: 0 } : { x: 3, z: 0 }));
    const setsOffBeside = (others: readonly Trip[]) => {
      const turns = new Turns();
      for (const other of others) turns.after(0, other);
      turns.giveWayTo("cart", [comesBy], CART, together);
      return turns.after(together, second).setsOff - together;
    };
    expect(setsOffBeside([])).toBe(0);
    const later = setsOffBeside([first]);
    expect(later).toBeGreaterThan(comesBy.length / LOOKS - 0.5);
    const off = (later * 1.2) % 1;
    expect(Math.min(off, 1 - off)).toBeGreaterThan(0.1);
  });

  it("has one wait on their feet until their way is clear", () => {
    const turns = new Turns();
    turns.after(0, goes("a", [0, 0], [6, 0]));
    // Their ways cross where both would be after the same time.
    const { rises, setsOff } = turns.after(0, goes("b", [5, -2.6], [5, 6], RISES));
    expect(rises).toBe(0);
    expect(setsOff).toBeGreaterThan(RISES);
  });

  it("has one keep to their bed or seat while somebody comes past just where they would stand", () => {
    const turns = new Turns();
    turns.after(0, goes("a", [0, 0], [6, 0]));
    const { rises, setsOff } = turns.after(0, goes("b", [2, 0.2], [2, 6], RISES));
    expect(rises).toBeGreaterThan(1.5);
    expect(setsOff).toBeCloseTo(rises + RISES);
  });

  it("has nobody come to stand where somebody who set off before them is still to pass, though they'd be there long before", () => {
    const turns = new Turns();
    const { there } = goes("a", [0, 0], [12, 0]);
    turns.after(0, goes("a", [0, 0], [12, 0]));
    const passes = there.findIndex(({ x }) => x > 8) / FOOTINGS_A_SECOND;
    const comes = goes("b", [8, 2], [8, 0.1]);
    const arrives = turns.after(0, comes).setsOff + comes.there.length / FOOTINGS_A_SECOND;
    expect(arrives).toBeGreaterThan(passes);
    expect(turns.after(0, goes("c", [8, -3], [8, -1.5])).setsOff).toBe(0);
  });

  it("has nobody lie down in a bed that somebody is still to pass right by, though they stand clear beside it", () => {
    const turns = new Turns();
    turns.after(0, goes("a", [0, 0], [12, 0]));
    const comes = goes("b", [8, 3], [8, 1.5]);
    const bed = roundRoom(0.4, 0.4).map((slice) => ({ ...slice, from: { x: 8, z: 0.4 }, to: { x: 8, z: 0.8 } }));
    expect(turns.nearOthersFor(0, comes)).toBe(0);
    expect(turns.nearOthersFor(0, { ...comes, bed })).toBeGreaterThan(0);
    expect(turns.after(0, { ...comes, bed }).setsOff).toBeGreaterThan(2);
  });

  it("tells where something that waits for nobody is still to pass, but not where it comes to stand itself", () => {
    const turns = new Turns();
    const spot = (x: number) => roundRoom(0.3, 1).map((slice) => ({ ...slice, from: { x, z: 0 }, to: { x, z: 0 } }));
    turns.giveWayTo("cart", [Array.from({ length: 8 * LOOKS + 1 }, (_, look) => ({ x: look / LOOKS, z: 0 }))], CART, 0);
    expect([turns.isToBePassed(spot(4), 0), turns.isToBePassed(spot(4), 6), turns.isToBePassed(spot(8), 0)]).toEqual([true, false, false]);
  });

  it("has whoever sets off later wait for something that waits for nobody, along every one of its ways, until it goes elsewhere", () => {
    const turns = new Turns();
    const along = (z: number) => Array.from({ length: 8 * LOOKS }, (_, look) => ({ x: look / LOOKS, z }));
    const crossing = () => goes("b", [3, 4], [3, 6]);
    turns.giveWayTo("cart", [along(0), along(5)], CART, 0);
    expect(turns.after(2.2, crossing()).setsOff).toBeGreaterThan(2.4);
    turns.giveWayTo("cart", [along(0)], CART, 0);
    expect(turns.after(2.2, crossing()).setsOff).toBe(2.2);
  });

  it("goes by how much room each of them takes, on their way and in their place", () => {
    const rooms = (reach: number) => ({ walking: roundRoom(reach, 1.8), there: roundRoom(reach, 1.8) });
    const waits = (reach: number) => takingTurns([{ ...goes("a", [0, 0], [0, 6]), rooms: rooms(reach) }, { ...goes("b", [0.8, 0], [0.8, 6]), rooms: rooms(reach) }])[1];
    expect(waits(0.3)).toBeLessThan(0.5);
    expect(waits(0.6)).toBeGreaterThan(0.5);
  });

  it("has others keep clear of both ways of whoever turns off to another: the old one until then, and the new one after", () => {
    const turns = new Turns();
    const [turnsOff, looks] = [3, 5 * LOOKS];
    const { there } = goes("a", [0, 0], [12, 0]);
    turns.after(0, goes("a", [0, 0], [12, 0]));
    const at = there[turnsOff * FOOTINGS_A_SECOND]!;
    expect(turns.goesOn(turnsOff, goes("a", [at.x, 0], [at.x, 9])).setsOff).toBe(turnsOff);
    const setsOff = (x: number, z: number, from = 0) => turns.nearOthersFor(from, goes("b", [x, z - 0.1], [x, z])) === 0;
    // Right on the old way before they turn off, on it further on, and on the new one.
    expect(Array.from({ length: looks }, (_, look) => setsOff(at.x / 2, 0, look / LOOKS)).some((isClear) => !isClear)).toBe(true);
    expect(Array.from({ length: looks }, (_, look) => setsOff(at.x + 2, 0, look / LOOKS)).every(Boolean)).toBe(true);
    expect(setsOff(at.x, 2)).toBe(false);
  });

  it("tells for how long somebody would be too near to others, longer beside them all along than across their way", () => {
    const turns = new Turns();
    turns.after(0, goes("a", [0, 0], [0, 12]));
    const { there } = goes("a", [0, 0], [0, 12]);
    const beside = turns.nearOthersFor(0, { ...goes("b", [0.2, 0], [0.2, 12]) });
    const across = turns.nearOthersFor(there.findIndex(({ z }) => z > 6) / FOOTINGS_A_SECOND - 2, goes("b", [-3, 6], [3, 6]));
    expect(beside).toBeGreaterThan(there.length / FOOTINGS_A_SECOND / 2);
    expect(across).toBeGreaterThan(0);
    expect(across).toBeLessThan(beside / 2);
    expect(turns.nearOthersFor(0, goes("b", [3, 0], [3, 12]))).toBe(0);
    // Whoever is about to go another way is in nobody's.
    expect(turns.nearOthersFor(0, goes("b", [0.2, 0], [0.2, 12]), ["a"])).toBe(0);
  });

  it("forgets whoever has arrived, and somebody's old way once they are given another", () => {
    const turns = new Turns();
    const crossing = goes("b", [3, -1], [3, 1]);
    turns.after(0, goes("a", [0, 0], [6, 0]));
    expect(turns.after(60, crossing).setsOff).toBe(60);
    turns.after(100, goes("a", [0, 0], [6, 0]));
    turns.after(100, goes("a", [0, 9], [6, 9]));
    expect(turns.after(101.5, crossing).setsOff).toBe(101.5);
  });

  it("tells of two who only just miss each other that they would meet if one of them were a little late", () => {
    const along = (x: number, z: number, ahead: number) => takesAlong(Array.from({ length: 6 * LOOKS }, (_, look) => (ahead + look / LOOKS) * (x === 0 ? 1 : -1)).map((gone) => (x === 0 ? { x: gone, z } : { x, z: gone })), roundRoom(0.4, 1.8));
    const goesFirst = along(0, 0, 0);
    const crosses = (seconds: number) => along(3, 0, -3 - seconds);
    expect(willMeet(goesFirst, crosses(0))).toBe(true);
    expect(willMeet(goesFirst, crosses(1.5))).toBe(false);
    expect(willMeet(goesFirst, crosses(1.5), LOOKS)).toBe(true);
    expect(willMeet(goesFirst, crosses(4), LOOKS)).toBe(false);
  });

  it("tells whether somebody meets any of several who go along together, whichever of them it is", () => {
    const row = [0, 1, 2].map((behind) => Array.from({ length: 6 * LOOKS }, (_, look) => ({ x: look / LOOKS - behind, z: 0 })));
    const ours = row.map((track) => takesAlong(track, roundRoom(0.2, 1.8)));
    expect(spreadOf(row)).toBeCloseTo(2);
    const standsAt = (z: number) => takesAlong([{ x: -1.5, z }], roundRoom(0.2, 1.8));
    expect(willMeet(ours[0]!, standsAt(0))).toBe(false);
    expect(willMeetAny(ours, spreadOf(row), standsAt(0))).toBe(true);
    expect(willMeetAny(ours, spreadOf(row), standsAt(1))).toBe(false);
  });

  it("tells after how many looks the first of several meets somebody, who stays where their way ends", () => {
    const row = [0, 1].map((behind) => takesAlong(Array.from({ length: 6 * LOOKS }, (_, look) => ({ x: look / LOOKS - behind, z: 0 })), roundRoom(0.2, 1.8)));
    const comesTo = (x: number) => takesAlong([{ x, z: 3 }, { x, z: 0 }], roundRoom(0.2, 1.8));
    const [near, far] = [firstMeeting(row, comesTo(2), 6 * LOOKS), firstMeeting(row, comesTo(4), 6 * LOOKS)];
    expect(near).toBeGreaterThan(LOOKS);
    expect(far - near).toBe(2 * LOOKS);
    expect(firstMeeting(row, comesTo(4), LOOKS)).toBe(Infinity);
    expect(firstMeeting(row, [], LOOKS)).toBe(Infinity);
  });
});
