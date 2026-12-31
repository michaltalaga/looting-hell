import { describe, expect, it } from "vitest";
import { roundRoom } from "../../../../../../src/presentation/battle/room/room";
import { Beds } from "../../../../../../src/presentation/camp/onFoot/going/beds";
import { Clock } from "../../../../../../src/presentation/camp/onFoot/going/clock";
import { Everybody } from "../../../../../../src/presentation/camp/onFoot/going/everybody";
import { atRest, inPlace, rebound } from "../../../../../../src/presentation/camp/onFoot/going/goer";
import type { Goer } from "../../../../../../src/presentation/camp/onFoot/going/goer";
import { Line } from "../../../../../../src/presentation/camp/onFoot/going/line";
import { Physique } from "../../../../../../src/presentation/camp/onFoot/going/physique";
import { Surroundings } from "../../../../../../src/presentation/camp/onFoot/going/surroundings";
import { STROLL } from "../../../../../../src/presentation/camp/onFoot/rooms";

/** Longer than anybody waits for others to leave their place, in seconds. */
const PATIENCE_LOST = 61;

const at = (id: string, x: number) => ({ id, doing: "stand" as const, x, z: 0, turn: 0 });
/** Somebody who stands here and is to be there. */
const bound = (id: string, from: number, to: number): Goer => rebound(atRest(at(id, from)), at(id, to), 0);

function lineOf(...goers: readonly Goer[]) {
  const clock = new Clock();
  const everybody = new Everybody(clock);
  const physique = new Physique({ hasReady: () => true, rooms: () => roundRoom(0.22, 1.8) }, STROLL, clock);
  const line = new Line(everybody, new Surroundings({ things: () => [] }, everybody, physique, new Beds(everybody, clock), clock), clock);
  everybody.become(goers);
  line.lineUp(goers.filter(({ waits }) => waits));
  return { clock, everybody, line };
}

describe("those still to be sent somewhere", () => {
  it("are told in the order in which they were asked to go, however they were known before, until they set off or are gone", () => {
    const { everybody } = lineOf(atRest(at("a", 0)), atRest(at("b", 5)), atRest(at("c", 10)));
    const waiting = () => everybody.waiting.map(({ bound: { id } }) => id);
    expect(waiting()).toEqual([]);
    everybody.put(bound("c", 10, 12));
    everybody.put(bound("a", 0, 2));
    everybody.put(bound("b", 5, 7));
    expect(waiting()).toEqual(["c", "a", "b"]);
    // Asked again, for another place, they keep their turn.
    everybody.put(bound("a", 0, 3));
    expect(waiting()).toEqual(["c", "a", "b"]);
    everybody.put(atRest(at("a", 3)));
    expect(waiting()).toEqual(["c", "b"]);
    everybody.become([bound("b", 5, 7), atRest(at("a", 3))]);
    expect(waiting()).toEqual(["b"]);
  });

  it("leave out whoever is lent out meanwhile", () => {
    const { everybody } = lineOf({ ...bound("a", 0, 2), lent: () => inPlace(at("a", 1)) }, bound("b", 5, 7));
    expect(everybody.waiting.map(({ bound: { id } }) => id)).toEqual(["b"]);
  });
});

describe("who goes next", () => {
  it("is whoever has a free place to go to, before those who wait for another's", () => {
    const { line } = lineOf(bound("behind", 0, 5), bound("ahead", 5, 10));
    expect(line.next()).toMatchObject({ goer: { bound: { id: "ahead" } }, how: "may wait" });
  });

  it("is whoever has something to do before those at leisure, who hold up only somebody who could go", () => {
    const strolls = (id: string, from: number, to: number): Goer => rebound(atRest(at(id, from)), { ...at(id, to), atLeisure: true }, 0);
    const [first, second, called] = [strolls("first", 0, 5), strolls("second", 10, 15), bound("called", 20, 25)];
    const { line } = lineOf(first, second, called);
    expect(line.next()).toMatchObject({ goer: { bound: { id: "called" } } });
    expect([first, second, called].map((goer) => line.isHoldingUp(goer))).toEqual([true, true, false]);
    line.letsGoFirst("called", true);
    expect(line.next()).toMatchObject({ goer: { bound: { id: "first" } } });
    expect(line.isHoldingUp(second)).toBe(false);
  });

  it("is nobody while somebody lent out is in the only one's place, but not for ever", () => {
    const { line, clock } = lineOf(bound("a", 0, 5), { ...atRest(at("b", 9)), lent: () => inPlace(at("b", 5)) });
    expect(line.next()).toBeNull();
    clock.pass(PATIENCE_LOST);
    expect(line.next()).toMatchObject({ goer: { bound: { id: "a" } }, how: "goes" });
  });

  it("has one of two who stand in each other's place step aside", () => {
    const { line } = lineOf(bound("a", 0, 5), bound("b", 5, 0));
    expect(line.next()).toMatchObject({ goer: { bound: { id: "a" } }, how: "steps aside" });
  });

  it("puts whoever lets others go first behind them, and has them go once nobody else is to leave", () => {
    const { line } = lineOf(bound("polite", 0, 5), bound("other", 10, 15));
    line.letsGoFirst("polite", true);
    expect(line.next()).toMatchObject({ goer: { bound: { id: "other" } } });
    line.letsGoFirst("other", true);
    expect(line.isHeldUp).toBe(false);
    expect(line.next()).toMatchObject({ goer: { bound: { id: "polite" } }, how: "goes" });
  });

  it("holds the polite ones up while somebody is about to set off, and no longer", () => {
    const [polite, leaving] = [bound("polite", 0, 5), { ...atRest(at("leaving", 10)), rises: 1, setsOff: 2, arrives: 8, rests: 8 }];
    const { line, clock } = lineOf(polite, leaving);
    line.letsGoFirst("polite", true);
    expect(line.isHeldUp).toBe(true);
    clock.pass(3);
    line.lineUp([polite]);
    expect(line.isHeldUp).toBe(false);
    expect(line.next()).toMatchObject({ goer: { bound: { id: "polite" } } });
  });

  it("lets whoever walks turn off to another place, unless they are nearly there", () => {
    const walking = { ...bound("a", 0, 5), setsOff: 1, arrives: 9, rests: 9 };
    const { line, clock } = lineOf(walking);
    clock.pass(4);
    line.lineUp([walking]);
    expect(line.turnsOff).toBe(walking);
    expect(line.next()).toBeNull();
    clock.pass(4.8);
    line.lineUp([walking]);
    expect(line.turnsOff).toBeUndefined();
  });
});
