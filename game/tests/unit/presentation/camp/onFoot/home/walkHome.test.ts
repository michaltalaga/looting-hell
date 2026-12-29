import { beforeEach, describe, expect, it } from "vitest";
import { glideAlong } from "../../../../../../src/presentation/battle/babylon/footwork";
import { roundRoom } from "../../../../../../src/presentation/battle/room/room";
import { Goings } from "../../../../../../src/presentation/camp/onFoot/goings";
import type { RelicWindow, WindowFor } from "../../../../../../src/presentation/camp/onFoot/home/relicWindow";
import { roundIt } from "../../../../../../src/presentation/camp/onFoot/home/lookingOn";
import { WalkHome } from "../../../../../../src/presentation/camp/onFoot/home/walkHome";
import { wayHome } from "../../../../../../src/presentation/camp/onFoot/routes";
import { apart } from "../../../../../../src/presentation/camp/onFoot/wayRound";
import type { Placement } from "../../../../../../src/presentation/camp/road/arrangeBand";
import { CEMETERY_GATE } from "../../../../../../src/presentation/camp/road/cemetery";
import { POSES } from "../../../../../../src/presentation/camp/road/poses";
import { turnedBetween, turnToward } from "../../../../../../src/presentation/camp/road/ground";
import { layRoad, offRoad } from "../../../../../../src/presentation/camp/road/roadPlan";

const LOOK = 0.1;
/** Longer than anybody needs to get anywhere here, in seconds. */
const LONG = 300;
const SAME = 0.05;
/** Whoever is this near to the relic looks on at it, in metres. */
const NEAR = 8;
const SLIM = roundRoom(0.25, 1.8);
const PLAN = layRoad([]);
/** A window halfway down the road, beside it. */
const HALFWAY = PLAN.road[Math.floor(PLAN.road.length / 2)]!;
const WINDOW: RelicWindow = { x: HALFWAY.x + 7, z: HALFWAY.z, turn: -60, over: 0.8, height: 0.8, fits: { wide: 0.6, tall: 0.8, deep: 0.4 }, peel: null };
/** One that no hand reaches, and where the shovel for it is to stand. */
const SHOVEL = { x: WINDOW.x - 3, z: WINDOW.z, turn: 120 };
const HIGH: RelicWindow = { ...WINDOW, over: 2.83, height: 2.83, peel: SHOVEL };
const RELIC = { lootId: "toe", bearerId: "keeper" };
const THREE = ["leader", "a", "b"];

const at = (id: string, x: number): Placement => ({ id, doing: "stand", x, z: -2, turn: 0 });
const PLACES = [...THREE, "keeper", "bearer"].map((id, index) => at(id, 2 * index));

let goings: Goings;
let home: WalkHome;
let window: WindowFor;
let isReady: boolean;
/** Whether it is known how much room somebody takes who sets a relic in. */
let isMeasured: boolean;
let isLayingToRest: boolean;
let busy: Set<string>;
/** Those who came in, in that order. */
let cameIn: string[];

beforeEach(() => {
  [window, isReady, isMeasured, isLayingToRest, busy, cameIn] = [WINDOW, true, true, false, new Set(), []];
  goings = new Goings({
    walker: (_id, from, way, { gait: { rounds }, turn, past }) => [glideAlong({ x: from.x, z: from.z, heading: ((180 - from.turn) * Math.PI) / 180 }, way, { rounds, heading: ((180 - turn) * Math.PI) / 180, past })],
    hasReady: () => true,
    rooms: Object.assign(() => SLIM, { knows: (_id: string, _poses: unknown, but?: "hands") => !but || isMeasured }),
    things: () => [],
  });
  goings.settle({ fighters: PLACES, villagers: [], beds: [] }, null);
  home = new WalkHome({ plan: PLAN, goings, hasReady: () => isReady, windowOf: () => window, isBusy: (id) => busy.has(id), isLayingToRest: () => isLayingToRest });
});

const pass = () => {
  home.pass(LOOK);
  goings.pass(LOOK);
  for (const { id } of PLACES) if (goings.stanceOf(id) && goings.isOnTheMove(id) && !cameIn.includes(id)) cameIn.push(id);
};
/** Lets time pass until something is so, and says for how long that was; fails if it never is. */
function until(isSo: () => boolean, seconds = LONG): number {
  for (let now = 0; now < seconds; now += LOOK) {
    if (isSo()) return now;
    pass();
  }
  throw new Error("It never was");
}
const isWhereTheyBelong = (id: string) => {
  const [own, now] = [goings.ownPlaceOf(id)!, goings.stanceOf(id)];
  return now !== null && apart(own, now) < SAME;
};
const isEverybodyHome = () => PLACES.every(({ id }) => isWhereTheyBelong(id));
const lookingOn = () => THREE.filter((id) => {
  const now = goings.stanceOf(id);
  return now && apart(now, WINDOW) < NEAR && !goings.isOnTheMove(id);
});

describe("coming home on foot", () => {
  it("is each to their own place at once, with nothing to bring and nobody to bury", () => {
    home.begin({ walkers: THREE, relic: null, mourns: false });
    expect(home.relicOut).toBeNull();
    until(isEverybodyHome);
    expect(cameIn[0]).toBe("leader");
  });

  it("is together with a relic: whoever wanted it brings it, the others come along and look on, and then all go where they belong", () => {
    home.begin({ walkers: THREE, relic: RELIC, mourns: false });
    expect(home.bringer).toEqual(RELIC);
    // Nobody is seen anywhere before they come in from the gate.
    pass();
    expect([...THREE, "keeper"].map((id) => goings.stanceOf(id))).toEqual([null, null, null, null]);
    until(() => goings.stanceOf("keeper") !== null);
    expect(apart(goings.stanceOf("keeper")!, wayHome(PLAN, 0).start)).toBeLessThan(1);
    until(() => home.relicOut === null);
    expect(cameIn[0]).toBe("keeper");
    expect(lookingOn()).toEqual(THREE);
    for (const id of THREE) {
      const now = goings.stanceOf(id)!;
      expect(Math.abs(turnedBetween(now.turn, turnToward(now, WINDOW)))).toBeLessThan(2);
    }
    // They stay a while.
    until(() => home.bringer === null);
    expect(lookingOn()).toEqual(THREE);
    until(isEverybodyHome);
  });

  it("has the relic wait for whoever is to see it, but not for good", () => {
    home.begin({ walkers: THREE, relic: RELIC, mourns: false });
    until(() => goings.isInPlace("keeper") && goings.stanceOf("keeper") !== null && apart(goings.stanceOf("keeper")!, WINDOW) < 2);
    // Somebody is kept from getting there.
    goings.lend("b", () => ({ ...at("b", 40), pose: POSES.stand }));
    const waited = until(() => home.relicOut === null);
    expect(waited).toBeGreaterThan(15);
    expect(waited).toBeLessThan(35);
  });

  it("doesn't wait for somebody who is needed to carry meanwhile", () => {
    home.begin({ walkers: THREE, relic: RELIC, mourns: false });
    until(() => goings.stanceOf("b") !== null);
    busy.add("b");
    goings.lend("b", () => ({ ...at("b", 40), pose: POSES.stand }));
    until(() => home.relicOut === null);
    expect(lookingOn()).toEqual(["leader", "a"]);
  });

  it("is to the graves for all but whoever has the relic, where there are dead to bury", () => {
    isLayingToRest = true;
    home.begin({ walkers: THREE, relic: RELIC, mourns: true });
    until(() => home.relicOut === null);
    expect(lookingOn()).toEqual([]);
    const isByTheGraves = (id: string) => goings.isInPlace(id) && Math.abs(goings.stanceOf(id)!.x - CEMETERY_GATE.x) < NEAR;
    until(() => THREE.every(isByTheGraves));
    for (let now = 0; now < 20; now += LOOK) pass();
    expect(THREE.every(isByTheGraves)).toBe(true);
    isLayingToRest = false;
    until(isEverybodyHome);
  });

  it("is to the graves with no relic too", () => {
    isLayingToRest = true;
    home.begin({ walkers: THREE, relic: null, mourns: true });
    until(() => THREE.every((id) => goings.stanceOf(id) !== null && goings.isInPlace(id)));
    expect(goings.stanceOf("leader")!.x).toBeLessThan(CEMETERY_GATE.x + NEAR);
    isLayingToRest = false;
    until(isEverybodyHome);
  });

  it("waits a little while for a building that is being put up, and is for everybody to their own place where the relic has none", () => {
    window = "not yet";
    home.begin({ walkers: THREE, relic: RELIC, mourns: false });
    const waited = until(() => home.bringer === null);
    expect(waited).toBeGreaterThan(5);
    expect(home.relicOut).toBeNull();
    until(isEverybodyHome);
    window = null;
    home.begin({ walkers: THREE, relic: RELIC, mourns: false });
    pass();
    expect(home.bringer).toBeNull();
    until(isEverybodyHome);
  });

  it("goes on to where the building's window is by then, and leaves off once that is gone", () => {
    home.begin({ walkers: THREE, relic: RELIC, mourns: false });
    until(() => goings.stanceOf("keeper") !== null);
    window = "not yet";
    for (let now = 0; now < 60; now += LOOK) pass();
    expect(home.relicOut).toBe(RELIC.lootId);
    window = { ...HIGH, x: HIGH.x + 1 };
    const moved = window;
    const isThereWithTheShovel = () => goings.stanceOf("keeper")?.pose.bears === "peel" && goings.isInPlace("keeper") && apart(goings.stanceOf("keeper")!, moved) < 2.7;
    until(isThereWithTheShovel);
    window = null;
    pass();
    expect([home.relicOut, home.bringer]).toEqual([null, null]);
    until(isEverybodyHome);
  });

  it("has whoever lifts it into a high window bear the long shovel all the way, and plant it where it is to stand once the relic is in", () => {
    window = HIGH;
    home.begin({ walkers: THREE, relic: RELIC, mourns: false });
    until(() => goings.stanceOf("keeper") !== null);
    const keeper = () => goings.stanceOf("keeper")!;
    until(() => {
      const isIn = home.relicOut === null;
      expect(keeper().pose).toMatchObject({ bears: "peel", loaded: !isIn });
      return isIn;
    });
    // It is empty from then on, but not out of their hands.
    until(() => {
      const { bears, loaded = false } = keeper().pose;
      expect([bears, loaded]).toEqual(["peel", false]);
      return (keeper().setUp?.share ?? 0) === 1;
    });
    expect(keeper().setUp).toMatchObject(SHOVEL);
    expect(apart(keeper(), SHOVEL)).toBeLessThan(0.6);
    expect(home.bringer).toEqual(RELIC);
    until(() => home.bringer === null);
    until(isEverybodyHome);
    expect(keeper().pose.bears).toBeUndefined();
  });

  it("waits until it is known from where the relic can be set in", () => {
    isMeasured = false;
    home.begin({ walkers: THREE, relic: RELIC, mourns: false });
    for (let now = 0; now < 20; now += LOOK) pass();
    expect([goings.stanceOf("keeper"), home.relicOut]).toEqual([null, RELIC.lootId]);
    isMeasured = true;
    until(() => home.relicOut === null);
    expect(lookingOn()).toEqual(THREE);
  });

  it("is over at once while the shovel is being put back", () => {
    window = HIGH;
    home.begin({ walkers: THREE, relic: RELIC, mourns: false });
    until(() => home.relicOut === null);
    until(() => goings.stanceOf("keeper")!.setUp !== undefined);
    home.end();
    expect(home.bringer).toBeNull();
    expect(isWhereTheyBelong("keeper")).toBe(true);
  });

  it("is over at once when nobody looks on", () => {
    for (const [seconds, at] of [[0, WINDOW], [1, WINDOW], [40, WINDOW], [0, HIGH], [40, HIGH]] as const) {
      window = at;
      home.begin({ walkers: THREE, relic: RELIC, mourns: false });
      for (let now = 0; now < seconds; now += LOOK) pass();
      home.end();
      expect([home.relicOut, home.bringer]).toEqual([null, null]);
      expect(isEverybodyHome()).toBe(true);
    }
  });

  it("waits until everybody can walk", () => {
    isReady = false;
    home.begin({ walkers: THREE, relic: RELIC, mourns: false });
    for (let now = 0; now < 20; now += LOOK) pass();
    expect(goings.stanceOf("leader")).toBeNull();
    isReady = true;
    until(() => goings.stanceOf("leader") !== null);
  });
});

describe("places to look on from", () => {
  it("are round the thing, all turned to it, with nobody straight before it or on the road, and as far apart as they have to be", () => {
    const places = roundIt(WINDOW, 3, PLAN.road)(1.3);
    expect(places.length).toBeGreaterThan(12);
    for (const [index, place] of places.entries()) {
      expect(Math.abs(turnedBetween(place.turn, turnToward(place, WINDOW)))).toBeLessThan(0.01);
      const aside = Math.abs(turnedBetween(WINDOW.turn, turnToward(WINDOW, place)));
      expect(apart(place, WINDOW) * Math.sin((aside * Math.PI) / 180)).toBeGreaterThan(1);
      expect(apart(place, WINDOW)).toBeGreaterThan(2.9);
      expect(offRoad(PLAN.road, place)).toBeGreaterThan(1.9);
      for (const other of places.slice(index + 1)) expect(apart(place, other)).toBeGreaterThan(1.2);
    }
  });
});
