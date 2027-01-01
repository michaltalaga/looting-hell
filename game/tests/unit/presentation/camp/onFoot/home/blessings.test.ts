import { beforeEach, describe, expect, it } from "vitest";
import type { Room } from "../../../../../../src/presentation/battle/room/room";
import { between, roundRoom } from "../../../../../../src/presentation/battle/room/room";
import { Goings } from "../../../../../../src/presentation/camp/onFoot/goings";
import { GraveWays } from "../../../../../../src/presentation/camp/onFoot/graveWays";
import type { Eulogize } from "../../../../../../src/presentation/camp/onFoot/home/blessings";
import { Blessings } from "../../../../../../src/presentation/camp/onFoot/home/blessings";
import { digRoom } from "../../../../../../src/presentation/camp/onFoot/inTheWay";
import { roomThere } from "../../../../../../src/presentation/camp/onFoot/rooms";
import { BY_ROPES } from "../../../../../../src/presentation/camp/onFoot/settingDown/byRopes";
import type { Obstacle } from "../../../../../../src/presentation/camp/onFoot/wayRound";
import { apart } from "../../../../../../src/presentation/camp/onFoot/wayRound";
import { CEMETERY, CEMETERY_GATE, graveOf } from "../../../../../../src/presentation/camp/road/cemetery";
import { glides } from "../../../../support/glides";

const LOOK = 0.1;
/** Longer than it takes to come to a grave and bless somebody there, in seconds. */
const LONG = 60;
const HOME = { id: "priest", doing: "stand", x: CEMETERY_GATE.x + 3, z: CEMETERY_GATE.z, turn: 0 } as const;
const WAYS = new GraveWays(CEMETERY);
const SLIM = roundRoom(0.25, 1.8);
/** Two graves that are dug one after the other: a row's middle, and its left end. */
const [FIRST, SECOND] = [0, 1] as const;
const [comes, lies] = [false, true].map((isLaid) => (grave: number) => ({ id: `dead${grave}`, grave, isLaid })) as [Bury, Bury];
type Bury = (grave: number) => { readonly id: string; readonly grave: number; readonly isLaid: boolean };

let goings: Goings;
let blessings: Blessings;
let priest: string | null;
let isBusy: boolean;
let digs: Room | "not yet";
/** What stands in the cemetery. */
let things: readonly Obstacle[];
let said: Parameters<Eulogize>[];

beforeEach(() => {
  [priest, isBusy, digs, said, things] = ["priest", false, [], [], []];
  goings = new Goings({ walker: glides, hasReady: () => true, rooms: () => SLIM, things: () => things.flatMap(({ from, to, clear }) => [roundRoom(clear, 1).map((slice) => ({ ...slice, from, to }))]) });
  goings.settle({ fighters: [], villagers: [HOME], beds: [] }, null);
  blessings = new Blessings({ goings, ways: WAYS, comers: { isBusy: () => isBusy }, priest: () => priest, eulogize: (...words) => said.push(words), roomToDig: () => digs });
});

const where = () => goings.stanceOf("priest")!;
const isBlessing = () => where().pose.clip === "bless" && goings.isInPlace("priest");
/** Has these be buried until something is so, and says where the priest was at every look; fails if it never is. */
function until(buried: readonly ReturnType<Bury>[], isSo: () => boolean) {
  const looks = [];
  for (let now = 0; now < LONG && !isSo(); now += LOOK) {
    blessings.see(buried);
    blessings.pass(LOOK);
    goings.pass(LOOK);
    looks.push(where());
  }
  if (!isSo()) throw new Error("It never was");
  return looks;
}
const isWaiting = () => goings.isInPlace("priest") && apart(where(), HOME) > 1;

describe("whoever blesses the dead", () => {
  it("is by the grave before the stretcher, in the way of nobody who is still to come, nor of the graves", () => {
    until([comes(FIRST), comes(SECOND)], isWaiting);
    expect(apart(where(), graveOf(FIRST))).toBeLessThan(3);
    const room = roomThere(SLIM, where());
    for (const grave of [FIRST, SECOND]) {
      expect(WAYS.isInTheWayTo(grave, room)).toBe(false);
      expect(between(digRoom(graveOf(grave)), room)).toBeGreaterThan(0);
    }
    expect([said, blessings.isBlessed(FIRST)]).toEqual([[], false]);
  });

  it("blesses whoever is there from where they wait, saying something over them once, and goes straight on to the next grave", () => {
    const all = [comes(FIRST), comes(SECOND)];
    until(all, isWaiting);
    const waits = where();
    blessings.haveCome(FIRST, BY_ROPES);
    expect(until(all, isBlessing).length * LOOK).toBeLessThan(1);
    expect(apart(where(), waits)).toBeLessThan(0.05);
    until(all, () => blessings.isBlessed(FIRST));
    expect(said).toEqual([["priest", "dead0", 0]]);
    // Those who carried the first of them are still there.
    const onward = until(all, () => isWaiting() && !isBlessing() && apart(where(), graveOf(SECOND)) < 3);
    expect(Math.max(...onward.map((place) => Math.min(apart(place, graveOf(FIRST)), apart(place, graveOf(SECOND)))))).toBeLessThan(4);
    blessings.haveCome(SECOND, BY_ROPES);
    until([lies(FIRST), comes(SECOND)], () => blessings.isBlessed(SECOND));
    expect(said.slice(1)).toEqual([["priest", "dead1", 1]]);
  });

  it("goes back only once those who carried the last of them leave", () => {
    blessings.haveCome(FIRST, BY_ROPES);
    until([comes(FIRST)], () => blessings.isBlessed(FIRST));
    const stays = where();
    expect(() => until([comes(FIRST)], () => apart(where(), stays) > 0.05)).toThrow();
    until([lies(FIRST)], () => goings.isInPlace("priest") && apart(where(), HOME) < 0.05);
  });

  it("steps up to the grave once the stretcher is there, where there is no room to wait near it", () => {
    const { x, z } = graveOf(FIRST);
    // All is full round the grave, but for the way up to it.
    const line = (fromX: number, fromZ: number, toX: number, toZ: number, clear: number): Obstacle => ({ from: { x: x + fromX, z: z + fromZ }, to: { x: x + toX, z: z + toZ }, clear });
    things = [line(3, -6, 3, 6, 1.6), line(-3, -6, -3, 6, 2), line(-3, 3, 3, 3, 1.6), line(-0.5, -4, -0.5, -2.2, 0.5)];
    expect(() => until([comes(FIRST)], () => goings.isInPlace("priest") && apart(where(), graveOf(FIRST)) < 3)).toThrow();
    blessings.haveCome(FIRST, BY_ROPES);
    until([comes(FIRST)], isBlessing);
    expect(apart(where(), graveOf(FIRST))).toBeLessThan(1.5);
  });

  it("finds another place to wait at when more are brought whose way that is in", () => {
    until([comes(FIRST)], isWaiting);
    const right = [2, 4].find((grave) => WAYS.isInTheWayTo(grave, roomThere(SLIM, where())))!;
    blessings.moreAreBrought();
    until([comes(FIRST), comes(right)], () => isWaiting() && !WAYS.isInTheWayTo(right, roomThere(SLIM, where())));
    expect(WAYS.isInTheWayTo(FIRST, roomThere(SLIM, where()))).toBe(false);
  });

  it("goes nowhere before it is known how much room digging takes", () => {
    digs = "not yet";
    expect(() => until([comes(FIRST)], () => apart(where(), HOME) > 0.05)).toThrow();
    digs = [];
    until([comes(FIRST)], isWaiting);
  });

  it("is waited for by nobody where there is no priest, or they carry somebody themselves", () => {
    expect(blessings.isBlessed(FIRST)).toBe(false);
    isBusy = true;
    expect(blessings.isBlessed(FIRST)).toBe(true);
    [priest, isBusy] = [null, false];
    expect(blessings.isBlessed(FIRST)).toBe(true);
  });

  it("counts the dead anew once nobody is left to bury, and is back at once when all is to be over", () => {
    blessings.haveCome(FIRST, BY_ROPES);
    until([comes(FIRST)], () => blessings.isBlessed(FIRST));
    blessings.end();
    expect(apart(where(), HOME)).toBe(0);
    blessings.see([comes(SECOND)]);
    blessings.haveCome(SECOND, BY_ROPES);
    until([comes(SECOND)], () => said.length === 2);
    expect(said.map(([, , before]) => before)).toEqual([0, 0]);
  });
});
