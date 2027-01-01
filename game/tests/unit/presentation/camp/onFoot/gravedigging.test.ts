import { beforeEach, describe, expect, it } from "vitest";
import { roundRoom } from "../../../../../src/presentation/battle/room/room";
import { Goings } from "../../../../../src/presentation/camp/onFoot/goings";
import type { Burial } from "../../../../../src/presentation/camp/onFoot/gravedigging";
import { Gravedigging } from "../../../../../src/presentation/camp/onFoot/gravedigging";
import { apart } from "../../../../../src/presentation/camp/onFoot/wayRound";
import { GraveWays } from "../../../../../src/presentation/camp/onFoot/graveWays";
import { CEMETERY, CEMETERY_GATE, graveOf } from "../../../../../src/presentation/camp/road/cemetery";
import { FILLED, isHeaped, OPEN, UNTOUCHED } from "../../../../../src/presentation/camp/road/graveWork";
import { glideAlong } from "../../../../../src/presentation/figures/footwork";
import { STOCK } from "../campFixtures";

const LOOK = 0.1;
/** Longer than it takes to walk to a grave and dig or fill it, in seconds. */
const LONG = 90;
const HOME = { id: "digger", doing: "stand", x: CEMETERY_GATE.x - 4, z: CEMETERY_GATE.z, turn: 0 } as const;
/** A grave in the middle of a row, those beside it, and the last one to the right. */
const [MIDDLE, RIGHT, LEFT, FAR_RIGHT] = [0, 4, 3, 2] as const;

const coming = (...graves: readonly number[]): readonly Burial[] => graves.map((grave) => ({ grave, marker: "cross", isLetIn: false, isLaid: false }));
const letIn = (grave: number): Burial => ({ grave, marker: "cross", isLetIn: true, isLaid: false });
const laidIn = (grave: number): Burial => ({ grave, marker: "cross", isLetIn: true, isLaid: true });

let goings: Goings;
let digging: Gravedigging;
let gravedigger: string | null;

beforeEach(() => {
  gravedigger = "digger";
  goings = new Goings({
    walker: (_id, from, way, { gait: { rounds }, turn, past }) => [glideAlong({ x: from.x, z: from.z, heading: ((180 - from.turn) * Math.PI) / 180 }, way, { rounds, heading: ((180 - turn) * Math.PI) / 180, past })],
    hasReady: () => true,
    rooms: () => roundRoom(0.25, 1.8),
    things: () => [],
  });
  goings.settle({ fighters: [], villagers: [HOME], beds: [] }, null);
  digging = new Gravedigging(goings, new GraveWays(CEMETERY), () => gravedigger, { stock: STOCK, hasReady: () => true, roomLeft: () => roundRoom(0.1, 1) });
});

const where = () => goings.stanceOf("digger")!;
/** Has these be buried until something is so, and says at which graves there was digging meanwhile, in that order; fails if it never is. */
function until(burials: readonly Burial[], isSo: () => boolean): readonly number[] {
  const dug: number[] = [];
  for (let now = 0; now < LONG * burials.length + LONG && !isSo(); now += LOOK) {
    const before = digging.graves;
    digging.see(burials);
    digging.pass(LOOK);
    goings.pass(LOOK);
    for (const [grave, { dug: far }] of digging.graves) {
      if (far <= (before.get(grave)?.dug ?? 0)) continue;
      if (dug.at(-1) !== grave) dug.push(grave);
      expect(digging.poseOf("digger")?.clip ?? null).toBe(gravedigger && "dig");
      if (gravedigger) expect(apart(where(), graveOf(grave))).toBeLessThan(2);
    }
  }
  if (!isSo()) throw new Error("It never was");
  return dug;
}
const isBegun = (grave: number) => (digging.graves.get(grave)?.dug ?? 0) > 1;
const areDug = (...graves: readonly number[]) => () => graves.every((grave) => digging.isDug(grave));

describe("whoever digs the graves", () => {
  it("breaks no ground while nobody is brought", () => {
    until([], () => goings.isInPlace("digger"));
    expect([digging.graves.size, digging.poseOf("digger"), apart(where(), HOME)]).toEqual([0, null, 0]);
  });

  it("digs a grave for each who is on their way, one after another in the order they come, and waits by the one furthest to the left, out of the way", () => {
    expect(until(coming(RIGHT, MIDDLE, LEFT), areDug(RIGHT, MIDDLE, LEFT))).toEqual([RIGHT, MIDDLE, LEFT]);
    until(coming(RIGHT, MIDDLE, LEFT), () => goings.isInPlace("digger") && digging.poseOf("digger") === null);
    expect(apart(where(), graveOf(LEFT))).toBeLessThan(2);
    expect([...digging.graves.values()]).toEqual([OPEN, OPEN, OPEN]);
  });

  it("has nobody carried to a grave until they have stepped aside from it", () => {
    until(coming(MIDDLE), areDug(MIDDLE));
    expect(digging.isReady(MIDDLE)).toBe(false);
    until(coming(MIDDLE), () => digging.isReady(MIDDLE));
    expect([goings.isInPlace("digger"), digging.poseOf("digger")]).toEqual([true, null]);
  });

  it("lets the next one in while whoever came before lies in a grave that isn't filled yet, unless that is in their way", () => {
    const bothDug = (grave: number) => {
      until(coming(grave, MIDDLE), areDug(grave, MIDDLE));
      until([laidIn(grave), ...coming(MIDDLE)], () => digging.isReady(MIDDLE));
      return isHeaped(digging.graves.get(grave)!);
    };
    expect(bothDug(FAR_RIGHT)).toBe(false);
    digging.end();
    expect(bothDug(RIGHT)).toBe(true);
  });

  it("fills a grave in while somebody goes to another, where nobody comes by", () => {
    until(coming(FAR_RIGHT, MIDDLE), areDug(FAR_RIGHT, MIDDLE));
    const burials = [laidIn(FAR_RIGHT), letIn(MIDDLE)];
    until(burials, () => digging.isFilled(FAR_RIGHT));
    expect(apart(where(), graveOf(FAR_RIGHT))).toBeLessThan(2);
    expect(digging.isReady(MIDDLE)).toBe(true);
  });

  it("leaves a grave for later that would be in the way of somebody who comes before", () => {
    until(coming(MIDDLE, RIGHT), areDug(MIDDLE));
    expect(() => until(coming(MIDDLE, RIGHT), areDug(RIGHT))).toThrow();
    expect(digging.graves.get(RIGHT)).toEqual(UNTOUCHED);
    expect(until(coming(RIGHT), areDug(RIGHT))).toEqual([RIGHT]);
  });

  it("finishes the hole begun, then fills in the grave of whoever lies in theirs, and only then digs on", () => {
    until(coming(RIGHT, MIDDLE, LEFT), () => isBegun(MIDDLE));
    const laid = [laidIn(RIGHT), ...coming(MIDDLE, LEFT)];
    expect(until(laid, () => digging.graves.get(RIGHT)!.filled > 0)).toEqual([MIDDLE]);
    expect([digging.isDug(MIDDLE), digging.poseOf("digger")!.clip]).toEqual([true, "shovel"]);
    until(laid, () => digging.isFilled(RIGHT));
    expect([digging.graves.get(RIGHT), digging.graves.get(LEFT)]).toEqual([FILLED, UNTOUCHED]);
    expect(until(coming(MIDDLE, LEFT), areDug(LEFT))).toEqual([LEFT]);
  });

  it("goes back to where they belong once nobody is left to bury, also from a hole half dug", () => {
    until(coming(MIDDLE), () => isBegun(MIDDLE));
    until([], () => digging.graves.size === 0 && goings.isInPlace("digger"));
    expect(apart(where(), HOME)).toBe(0);
  });

  it("isn't needed for it: where nobody keeps the graves, they are dug and filled in all the same", () => {
    gravedigger = null;
    expect(until(coming(RIGHT, MIDDLE), areDug(RIGHT, MIDDLE))).toEqual([RIGHT, MIDDLE]);
    until([laidIn(RIGHT)], () => digging.isFilled(RIGHT));
    expect(apart(where(), HOME)).toBe(0);
  });
});
