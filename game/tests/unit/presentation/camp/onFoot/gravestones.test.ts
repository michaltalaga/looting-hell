import { beforeEach, describe, expect, it } from "vitest";
import { roundRoom } from "../../../../../src/presentation/battle/room/room";
import { BEARINGS, BEHIND_IT, EMPTY_HANDED } from "../../../../../src/presentation/camp/onFoot/bearing";
import { Goings } from "../../../../../src/presentation/camp/onFoot/goings";
import type { Unmarked } from "../../../../../src/presentation/camp/onFoot/gravestones";
import { Gravestones } from "../../../../../src/presentation/camp/onFoot/gravestones";
import type { Stance } from "../../../../../src/presentation/camp/onFoot/performer";
import type { Gait } from "../../../../../src/presentation/camp/onFoot/rooms";
import { apart } from "../../../../../src/presentation/camp/onFoot/wayRound";
import type { Marker } from "../../../../../src/presentation/camp/road/cemetery";
import { GraveWays } from "../../../../../src/presentation/camp/onFoot/graveWays";
import { CEMETERY, graveOf, headOf } from "../../../../../src/presentation/camp/road/cemetery";
import { glideAlong } from "../../../../../src/presentation/figures/footwork";
import { STOCK } from "../campFixtures";

const LOOK = 0.1;
/** Longer than all of it takes, in seconds. */
const LONG = 200;
/** Farther than anybody gets, or anything is moved, from one look to the next, in metres. */
const JUMP = 0.3;
const HOME = { id: "digger", doing: "stand", ...STOCK.cross, x: STOCK.cross.x - 6 } as const;
const SPADE = roundRoom(0.1, 1);

const filled = (grave: number, marker: Marker): Unmarked => ({ grave, marker, isFilled: true });
const yetOpen = (grave: number, marker: Marker): Unmarked => ({ grave, marker, isFilled: false });

let goings: Goings;
let stones: Gravestones;
let gravedigger: string | null;
let isReady: boolean;
/** How whoever digs was to go, each time a way was looked for. */
let gaits: Gait[];

/** What is seen of it at one moment. */
interface Look {
  readonly stance: Stance;
  readonly out: Marker | null;
  readonly isSpadeLeft: boolean;
  readonly marked: readonly number[];
}

beforeEach(() => {
  [gravedigger, isReady, gaits] = ["digger", true, []];
  goings = new Goings({
    walker: (_id, from, way, { gait, turn, past }) => {
      gaits.push(gait);
      return [glideAlong({ x: from.x, z: from.z, heading: ((180 - from.turn) * Math.PI) / 180 }, way, { rounds: gait.rounds, heading: ((180 - turn) * Math.PI) / 180, past })];
    },
    hasReady: () => true,
    rooms: () => roundRoom(0.25, 1.8),
    things: () => stones.rooms,
  });
  goings.settle({ fighters: [], villagers: [HOME], beds: [] }, null);
  stones = new Gravestones(goings, new GraveWays(CEMETERY), () => gravedigger, { stock: STOCK, hasReady: () => isReady, roomLeft: () => SPADE });
});

/** Has these graves be marked until something is so, and says all that was seen meanwhile; fails if it never is. */
function until(unmarked: readonly Unmarked[], isSo: () => boolean, seconds = LONG): readonly Look[] {
  const looks: Look[] = [];
  for (let now = 0; now < seconds && !isSo(); now += LOOK) {
    stones.see(unmarked);
    stones.pass(LOOK);
    goings.pass(LOOK);
    looks.push({ stance: goings.stanceOf("digger")!, out: stones.isOut, isSpadeLeft: stones.leftBy("digger") !== null, marked: unmarked.filter(({ grave }) => stones.isMarked(grave)).map(({ grave }) => grave) });
  }
  if (!isSo()) throw new Error("It never was");
  return looks;
}
const isAtRest = () => !stones.isGoingOn && goings.isInPlace("digger");
const areMarked = (...graves: readonly number[]) => () => graves.every((grave) => stones.isMarked(grave));
/** The different things that come one after another in a list. */
const turns = <Item>(items: readonly Item[]): readonly Item[] => items.filter((item, index) => index === 0 || item !== items[index - 1]);

describe("whoever digs the graves marks them", () => {
  it("leaves the spade standing, fetches the marker, sets it up at the head of the grave, and comes back for the spade", () => {
    const looks = until([filled(0, "stone")], () => areMarked(0)() && isAtRest());
    expect(turns(looks.map(({ isSpadeLeft }) => isSpadeLeft))).toEqual([false, true, false]);
    expect(turns(looks.map(({ out }) => out))).toEqual([null, "stone", null]);
    // Nothing is taken up before the spade is out of their hands, and nothing is in both.
    expect(looks.every(({ stance: { pose }, isSpadeLeft }) => !pose.bears || (isSpadeLeft && !pose.holds))).toBe(true);
    expect(looks.filter(({ out }) => out !== null).every(({ stance: { pose }, out }) => pose.bears === out)).toBe(true);
    expect(apart(goings.stanceOf("digger")!, HOME)).toBe(0);
    expect([stones.rooms, looks.at(-1)!.stance.pose.holds]).toEqual([[], true]);
  });

  it("takes it from where it stands ready to right behind where it is to stand, with nothing jumping", () => {
    const looks = until([filled(0, "cross")], areMarked(0));
    const settings = looks.flatMap(({ stance }) => (stance.setUp ? [{ ...stance.setUp, by: stance }] : []));
    const [first, last] = [settings[0]!, settings.at(-1)!];
    expect([first.share, last.share]).toEqual([1, 1]);
    expect([apart(first, STOCK.cross), apart(last, headOf(graveOf(0)))]).toEqual([0, 0]);
    for (const { by, ...there } of settings) expect(Math.abs(apart(by, there) - BEHIND_IT)).toBeLessThan(0.1);
    // In between it is in their hands alone.
    expect(Math.min(...settings.map(({ share }) => share))).toBe(0);
    expect(looks.slice(1).every(({ stance }, index) => apart(stance, looks[index]!.stance) < JUMP)).toBe(true);
  });

  it("walks as such a thing is carried, and empty-handed to it and back", () => {
    until([filled(0, "stone")], () => areMarked(0)() && isAtRest());
    expect(turns(gaits).slice(0, 3)).toEqual([EMPTY_HANDED, BEARINGS.stone.gait, EMPTY_HANDED]);
    expect(turns(gaits).slice(3).every(({ stands }) => stands.holds)).toBe(true);
  });

  it("marks one grave after another, and goes for the spade only then", () => {
    const looks = until([filled(1, "cross"), filled(0, "stone")], () => areMarked(0, 1)() && isAtRest());
    expect(turns(looks.map(({ marked }) => marked.length))).toEqual([0, 1, 2]);
    expect(looks.find(({ marked }) => marked.length === 1)!.marked).toEqual([1]);
    expect(turns(looks.map(({ isSpadeLeft }) => isSpadeLeft))).toEqual([false, true, false]);
  });

  it("begins nothing while somebody is still to be buried, but sets up what is on its way, and then takes the spade", () => {
    expect(() => until([filled(0, "cross"), yetOpen(1, "stone")], () => stones.isGoingOn, 20)).toThrow();
    until([filled(0, "cross"), filled(1, "stone")], () => stones.isOut === "cross");
    until([filled(0, "cross"), filled(1, "stone"), yetOpen(2, "board")], isAtRest);
    expect([0, 1, 2].map((grave) => stones.isMarked(grave))).toEqual([true, false, false]);
    expect(stones.leftBy("digger")).toBeNull();
  });

  it("carries nothing on to a grave that is there no more", () => {
    until([filled(0, "cross")], () => goings.stanceOf("digger")!.pose.clip === BEARINGS.cross.gait.stands.clip && goings.isOnTheMove("digger"));
    const looks = until([], isAtRest);
    expect([looks.at(-1)!.out, looks.at(-1)!.stance.pose.bears, stones.isMarked(0)]).toEqual([null, undefined, false]);
  });

  it("waits with the spade in hand until all that takes is at hand", () => {
    isReady = false;
    expect(() => until([filled(0, "cross")], () => stones.leftBy("digger") !== null, 20)).toThrow();
    isReady = true;
    until([filled(0, "cross")], areMarked(0));
  });

  it("is all over at once when nobody looks on any more", () => {
    until([filled(0, "cross")], () => stones.isOut === "cross");
    goings.putInPlace("digger");
    stones.end();
    expect([stones.isGoingOn, stones.isOut, stones.leftBy("digger"), stones.rooms]).toEqual([false, null, null, []]);
  });

  it("isn't needed for it: where nobody keeps the graves, they are marked all the same once they are filled in", () => {
    gravedigger = null;
    until([filled(0, "cross"), yetOpen(1, "stone")], areMarked(0));
    expect(stones.isMarked(1)).toBe(false);
  });
});
