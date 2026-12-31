import { beforeEach, describe, expect, it } from "vitest";
import { roundRoom } from "../../../../../src/presentation/battle/room/room";
import type { Bearer } from "../../../../../src/presentation/camp/components/bearers";
import { CampBearers } from "../../../../../src/presentation/camp/components/bearers";
import { Goings } from "../../../../../src/presentation/camp/onFoot/goings";
import type { BroughtHome, Helpers, HomecomingPaths } from "../../../../../src/presentation/camp/onFoot/home/broughtHome";
import { broughtHome } from "../../../../../src/presentation/camp/onFoot/home/broughtHome";
import type { ToGrave } from "../../../../../src/presentation/camp/onFoot/home/burials";
import type { ToBed } from "../../../../../src/presentation/camp/onFoot/home/sickbeds";
import { handsFor } from "../../../../../src/presentation/camp/onFoot/home/trips";
import { DROLLERIES } from "../../../../../src/presentation/camp/onFoot/home/whatGoesWrong";
import type { Stance } from "../../../../../src/presentation/camp/onFoot/performer";
import { LIE_IN_SIGHT, startOf, wayToGrave } from "../../../../../src/presentation/camp/onFoot/routes";
import { isLying } from "../../../../../src/presentation/camp/onFoot/upAndDown";
import type { Obstacle } from "../../../../../src/presentation/camp/onFoot/wayRound";
import { apart } from "../../../../../src/presentation/camp/onFoot/wayRound";
import type { Placement } from "../../../../../src/presentation/camp/road/arrangeBand";
import { graveOf } from "../../../../../src/presentation/camp/road/cemetery";
import type { Doing } from "../../../../../src/presentation/camp/road/gathering";
import { isCovered, OPEN } from "../../../../../src/presentation/camp/road/graveWork";
import { POSES } from "../../../../../src/presentation/camp/road/poses";
import { layRoad } from "../../../../../src/presentation/camp/road/roadPlan";
import { glides, glidesOn } from "../../../support/glides";
import { STOCK } from "../campFixtures";

const LOOK = 0.1;
/** Longer than one stretcher needs to get anywhere, and longer than all of them do, in seconds. */
const LONG = 240;
/** Farther than anybody gets from one look to the next, in metres. */
const JUMP = 0.3;
/** Two are at the same spot, in metres. */
const SAME = 0.05;
const BED = { x: -6, z: 2, turn: 0 };
/** The room everybody here takes. */
const SLIM = roundRoom(0.25, 1.8);
const PLAN = layRoad([]);
const COMES_IN = { x: 0, z: -8 };
/** What everybody who comes by can't help staring at, on this side of the bridge. */
const TENT: Bearer = { id: "tent", components: { distracts: { from: 12 } }, standing: () => ({ x: -13, z: 5, turn: 0 }) };

const at = (id: string, x: number, doing: Doing = "stand"): Placement => ({ id, doing, x, z: -2, turn: 0 });
const HURT: Placement = { ...at("hurt", 0, "lie"), ...BED };
const HANDS = ["a", "b", "c", "d"];
const THE_BAND = [...HANDS.map((id, index) => at(id, 2 + index)), at("priest", 8), at("digger", 9)];
const toBed: ToBed = { id: "hurt", bed: BED };
const toGrave = (grave: number): ToGrave => ({ id: `dead${grave}`, grave, marker: "stone" });

let goings: Goings;
let home: BroughtHome["homecoming"];
let burials: BroughtHome["burials"];
let sickbeds: BroughtHome["sickbeds"];
let helpers: Helpers;
let isReady: boolean;
let canWalk: boolean;
/** Whether some who walk home are still finding out where to go, unseen. */
let areGathering: boolean;
let inTheWay: readonly Obstacle[];
/** How often it was asked what is in the way, to work out one. */
let asked: number;
/** The drolleries there are, by id. */
let drolleries: readonly string[];
let bearers: CampBearers;
/** What the priest was to say something about: by whom, over whom, and how many were blessed before. */
let eulogies: Parameters<HomecomingPaths["eulogize"]>[];

beforeEach(() => {
  [isReady, canWalk, areGathering, inTheWay, asked, drolleries, bearers, eulogies] = [true, true, false, [], 0, [], new CampBearers(), []];
  helpers = { priest: null, gravedigger: null, carer: null };
  goings = new Goings({
    walker: glides,
    hasReady: () => true,
    rooms: () => SLIM,
    things: () => home.rooms,
  });
  ({ homecoming: home, burials, sickbeds } = broughtHome({
    plan: PLAN,
    goings,
    hasReady: () => isReady,
    isAnybodyToCome: () => areGathering || goings.isAnybodyToCome,
    stepsOf: () => (canWalk ? { stride: 1.4, settles: 0.2, goes: glidesOn } : null),
    inTheWayOf: () => {
      asked += 1;
      return inTheWay;
    },
    helpers: () => helpers,
    markers: { stock: STOCK, hasReady: () => isReady, roomLeft: () => roundRoom(0.1, 1) },
    hasDrollery: (id) => drolleries.includes(id),
    eulogize: (...said) => eulogies.push(said),
    bearers,
  }));
  goings.settle({ fighters: [...THE_BAND, HURT], villagers: [], beds: [BED] }, null);
});

const stanceOf = (id: string): Stance | null => goings.stanceOf(id) ?? home.stanceOf(id);
/** Lets time pass until something is so, and says how everybody was at every look; fails if it never is. */
function until(isSo: () => boolean, seconds = LONG): readonly ReadonlyMap<string, Stance | null>[] {
  const looks: ReadonlyMap<string, Stance | null>[] = [];
  for (let now = 0; now < seconds; now += LOOK) {
    if (isSo()) return looks;
    home.pass(LOOK);
    goings.pass(LOOK);
    looks.push(new Map([...HANDS, "priest", "digger", "hurt", "dead0", "dead1"].map((id) => [id, stanceOf(id)])));
  }
  if (!isSo()) throw new Error("It never was");
  return looks;
}
const litterOf = (id: string) => home.litters.find(({ carries }) => carries === id)!;
const isOver = () => !home.isGoingOn;
const filledOf = (grave: number) => burials.graves.get(grave)?.filled ?? 0;
const isDug = (grave: number) => burials.graves.get(grave)?.dug === OPEN.dug;
const whole = (looks: readonly ReadonlyMap<string, Stance | null>[], id: string) => looks.flatMap((look) => look.get(id) ?? []);
/** Whether the priest stands by a grave and blesses somebody. */
const isBlessing = () => stanceOf("priest")!.pose.clip === "bless" && goings.isInPlace("priest");
const jumps = (stances: readonly Stance[]) => Math.max(0, ...stances.slice(1).map((stance, index) => apart(stance, stances[index]!)));
const isIn = (id: string, place: { readonly x: number; readonly z: number }) => apart(stanceOf(id)!, place) < SAME;

describe("bringing the wounded home", () => {
  it("has whoever walks about wait for the stretcher to go by", () => {
    home.bring([toBed], { inHell: HANDS, inCamp: [], areReady: true });
    until(() => stanceOf("hurt") !== null && stanceOf("hurt")!.z < 30);
    // Across the road, and there before the stretcher unless they wait.
    goings.send("digger", { x: -5, z: -1, turn: 0, doing: "stand" });
    const looks = until(() => goings.isInPlace("digger"));
    const near = looks.map((look) => Math.min(...["a", "b", "hurt"].flatMap((id) => look.get(id) ?? []).map((other) => apart(other, look.get("digger")!))));
    expect(Math.min(...near)).toBeGreaterThan(0.4);
  });

  it("has whoever comes next wait before the beds until those before them lie in theirs, and their bearers are gone", () => {
    const other = { x: -4.4, z: 2, turn: 0 };
    goings.settle({ fighters: [...THE_BAND, HURT, { ...at("hurt2", 0, "lie"), ...other }], villagers: [], beds: [BED, other] }, null);
    home.bring([toBed, { id: "hurt2", bed: other }], { inHell: HANDS, inCamp: [], areReady: true });
    until(() => !home.isBusy("a"));
    expect(isIn("hurt", BED)).toBe(true);
    expect(apart(stanceOf("hurt2")!, other)).toBeGreaterThan(4);
    // Whoever walks past goes round the one that waits.
    expect(home.rooms).toHaveLength(1);
    const looks = until(isOver);
    const near = looks.flatMap((look) => ["a", "b"].flatMap((one) => ["c", "d"].map((two) => apart(look.get(one)!, look.get(two)!))));
    expect(Math.min(...near)).toBeGreaterThan(0.4);
    expect(home.rooms).toEqual([]);
  });

  it("has them go slower for whoever was on their way before them and crosses theirs, with no look for another way", () => {
    const asks: number[] = [];
    const { x, z } = PLAN.road.find((place) => place.z > PLAN.gate.z - 14)!;
    const slower = [8, 10, 12, 13, 14, 16].map((far) => {
      goings.send("digger", null);
      goings.settle({ fighters: [...THE_BAND.slice(0, -1), { ...at("digger", x - far), z }, HURT], villagers: [], beds: [BED] }, null);
      goings.send("digger", { x: x + 12, z, turn: 0, doing: "stand" });
      goings.pass(LOOK);
      home.bring([toBed], { inHell: HANDS, inCamp: [], areReady: true });
      asked = 0;
      const looks = until(isOver).filter((look) => look.get("hurt"));
      asks.push(asked);
      for (const look of looks) for (const id of ["a", "b", "hurt"]) expect(apart(look.get(id)!, look.get("digger")!)).toBeGreaterThan(0.4);
      const onTheRoad = whole(looks, "hurt").filter((place) => place.z > z);
      const steps = onTheRoad.slice(1).map((place, index) => apart(place, onTheRoad[index]!)).slice(15);
      return steps.filter((step) => step < 0.9 * Math.max(...steps)).length;
    });
    expect(Math.max(...slower)).toBeGreaterThan(5);
    expect(Math.min(...slower)).toBe(0);
    expect(Math.max(...asks)).toBeLessThan(5);
  });

  it("has them stop where many cross their way one after another, and look for another way only once they may go on", () => {
    const { x, z } = PLAN.road.find((place) => place.z > PLAN.gate.z - 14)!;
    const file = ["digger", "priest", "c", "d", "e", "f", "g"].map((id, index) => ({ ...at(id, x - 13 - index * 1.5), z }));
    goings.settle({ fighters: [...THE_BAND.slice(0, 2), ...file, HURT], villagers: [], beds: [BED] }, null);
    for (const { id, x: from } of file) goings.send(id, { x: from + 28, z, turn: 0, doing: "stand" });
    goings.pass(LOOK);
    home.bring([toBed], { inHell: ["a", "b"], inCamp: [], areReady: true });
    asked = 0;
    const onTheRoad = whole(until(isOver), "hurt").filter((place) => place.z > z);
    expect(onTheRoad.slice(1).filter((place, index) => index > 10 && apart(place, onTheRoad[index]!) < 0.01).length).toBeGreaterThan(5);
    expect(asked).toBeLessThan(5);
  });

  it("has two carry them from the gate of Hell to their bed, and go back to where they belong", () => {
    expect(home.bring([toBed], { inHell: HANDS, inCamp: [], areReady: true })).toEqual(["hurt"]);
    expect(sickbeds.isBed(BED)).toBe(true);
    const looks = until(isOver);
    const hurt = whole(looks, "hurt");
    expect(apart(hurt[0]!, PLAN.gate)).toBeLessThan(6);
    expect(jumps(hurt)).toBeLessThan(JUMP);
    expect(hurt.every(({ pose }) => pose.raised > 0)).toBe(true);
    expect(isIn("hurt", BED)).toBe(true);
    expect(isLying(stanceOf("hurt")!.pose)).toBe(true);
    until(() => HANDS.every((id, index) => goings.isInPlace(id) && isIn(id, THE_BAND[index]!)));
    // The stretcher stays as their bed.
    expect(home.litters).toHaveLength(1);
  });

  it("puts the stretcher away once whoever lay on it is up and gone", () => {
    home.bring([toBed], { inHell: HANDS, inCamp: [], areReady: true });
    until(isOver);
    goings.settle({ fighters: [...THE_BAND, at("hurt", -4)], villagers: [], beds: [] }, COMES_IN);
    until(() => home.litters.length === 0);
    expect(sickbeds.isBed(BED)).toBe(false);
  });

  it("doesn't set off before everybody has their moves at hand", () => {
    isReady = false;
    home.bring([toBed], { inHell: HANDS, inCamp: [], areReady: true });
    for (let look = 0; look < 50; look += 1) home.pass(LOOK);
    expect([home.litters, stanceOf("hurt"), stanceOf("a")]).toEqual([[], null, null]);
    isReady = true;
    home.pass(LOOK);
    expect(home.litters).toHaveLength(1);
  });

  it("has whoever can't be seen to be carried, as the moves for it can't be had, be in their bed", () => {
    canWalk = false;
    home.bring([toBed], { inHell: HANDS, inCamp: [], areReady: true });
    home.pass(LOOK);
    expect([home.isGoingOn, isIn("hurt", BED), home.litters]).toEqual([false, true, []]);
  });

  it("has nobody go back for another one: where there are too few hands, the first of them are where they belong already", () => {
    expect(home.bring([toBed, toGrave(0), toGrave(1)], { inHell: ["a", "b", "c"], inCamp: ["d"], areReady: true })).toEqual(["dead0", "dead1"]);
    expect([home.isCarried("hurt"), isIn("hurt", BED)]).toEqual([false, true]);
    until(isOver);
    home.bring([toBed, toGrave(0), toGrave(1)], { inHell: ["a", "b", "c"], inCamp: [], areReady: true });
    expect([[...burials.graves.keys()], home.isBusy("c")]).toEqual([[1], false]);
  });

  it("has one who was in the battle and one who wasn't carry together where both are left over", () => {
    home.bring([toBed, toGrave(0)], { inHell: ["a"], inCamp: ["b", "c", "d"], areReady: true });
    expect(["a", "b", "c", "d"].map((id) => home.isBusy(id))).toEqual([true, true, true, true]);
    until(isOver);
    expect(isIn("hurt", BED)).toBe(true);
  });

  it("carries nobody where there is only one who could", () => {
    expect(home.bring([toBed, toGrave(0)], { inHell: ["a"], inCamp: [], areReady: true })).toEqual([]);
    expect(home.isGoingOn).toBe(false);
  });

  it("comes out of the gate only behind those who walk home", () => {
    const [start, near] = [startOf(PLAN).rear, PLAN.gate.z - 6];
    goings.comeIn(["c", "d"], () => ({ start, past: () => [{ x: start.x, z: near }] }));
    home.bring([toBed], { inHell: ["a", "b"], inCamp: [], areReady: true });
    until(() => home.litters.length > 0);
    for (const id of ["c", "d"]) expect(stanceOf(id)!.z).toBeLessThan(startOf(PLAN).front.z - 0.5);
    const looks = until(isOver);
    const between = looks.flatMap((look) => ["a", "b", "hurt"].flatMap((one) => ["c", "d"].map((two) => apart(look.get(one)!, look.get(two)!))));
    expect(Math.min(...between)).toBeGreaterThan(0.4);
  });

  it("waits for those who walk home also while they still find out where to go", () => {
    areGathering = true;
    home.bring([toBed], { inHell: HANDS, inCamp: [], areReady: true });
    for (let now = 0; now < 5; now += LOOK) home.pass(LOOK);
    expect(home.litters).toEqual([]);
    areGathering = false;
    until(() => home.litters.length > 0, 5);
  });
});

describe("fetching the fallen from the gate of Hell", () => {
  it("has whoever wasn't in the battle stand ready there by those who lie there, and take them up at once", () => {
    home.bring([toGrave(0)], { inHell: [], inCamp: HANDS, areReady: true });
    const [{ at: middle }] = home.litters as [ReturnType<typeof litterOf>];
    expect(apart(middle, PLAN.gate)).toBeLessThan(10);
    for (const id of ["a", "b"]) expect(apart(stanceOf(id)!, middle)).toBeLessThan(1.5);
    const looks = until(() => litterOf("dead0").held === 1, 4);
    for (const id of ["a", "b", "dead0"]) expect(jumps(whole(looks, id))).toBe(0);
    const onward = until(isOver);
    for (const id of ["a", "b", "dead0"]) expect(jumps(whole(onward, id))).toBeLessThan(JUMP);
  });

  it("has them wait with the stretcher in their hands until everybody who walks home is out of the gate, and the others with a stretcher come after them", () => {
    const start = startOf(PLAN).rear;
    goings.comeIn(["c", "d"], () => ({ start, past: () => [{ x: start.x, z: 40 }] }));
    home.bring([toBed, toGrave(0)], { inHell: ["a", "b"], inCamp: ["priest", "digger"], areReady: true });
    const from = stanceOf("dead0")!;
    const looks = until(() => stanceOf("dead0")!.z < from.z - 1);
    const lies = looks.map((look) => look.get("dead0")!);
    expect(lies.filter(({ pose }) => pose.raised === lies.at(-1)!.pose.raised).length * LOOK).toBeGreaterThan(1);
    for (const id of ["c", "d"]) expect(stanceOf(id)!.z).toBeLessThan(from.z);
    expect(looks.filter((look) => look.get("dead0")!.z === from.z && look.get("hurt"))).toEqual([]);
    expect(until(() => stanceOf("hurt") !== null).length * LOOK).toBeLessThan(10);
    const together = until(isOver).flatMap((look) => ["a", "b", "hurt"].flatMap((one) => ["priest", "digger", "dead0"].map((two) => (look.get(one) && look.get(two) ? apart(look.get(one)!, look.get(two)!) : Infinity))));
    expect(Math.min(...together)).toBeGreaterThan(0.4);
  });

  it("has those bound for beds brought in the order given, and those for graves too, whoever goes first", () => {
    const beds = [BED, { ...BED, x: -4.4 }];
    const hurt = beds.map((bed, index): ToBed => ({ id: `hurt${index}`, bed }));
    expect(home.bring([...hurt, toGrave(1), toGrave(0)], { inHell: ["a", "b"], inCamp: ["c", "d"], areReady: true })).toEqual(["dead1", "dead0"]);
    home.end();
    expect(home.bring([...hurt, toGrave(1)], { inHell: ["a", "b", "c", "d"], inCamp: ["priest", "digger"], areReady: true })).toEqual(["dead1", "hurt0", "hurt1"]);
    home.end();
    expect(home.bring(hurt, { inHell: ["a", "b"], inCamp: ["c", "d"], areReady: true })).toEqual(["hurt0", "hurt1"]);
    expect(litterOf("hurt0").front).toBe("c");
  });

  it("has as many carried at once as can lie apart there in sight, and whoever finds no room there be seen only once somebody comes for them", () => {
    const many = Array.from({ length: handsFor(LIE_IN_SIGHT) }, (_, index) => at(`hand${index}`, 12 + index));
    goings.settle({ fighters: [...THE_BAND, ...many], villagers: [], beds: [] }, null);
    const dead = Array.from({ length: LIE_IN_SIGHT + 2 }, (_, grave) => toGrave(grave));
    expect(home.bring(dead, { inHell: [], inCamp: many.map(({ id }) => id), areReady: true })).toHaveLength(LIE_IN_SIGHT);
    const places = home.litters.map(({ at: middle }) => middle);
    expect(places).toHaveLength(LIE_IN_SIGHT);
    const near = places.flatMap((one, index) => places.slice(index + 1).map((other) => apart(one, other)));
    expect(Math.min(...near)).toBeGreaterThan(1);
    expect(home.rooms).toHaveLength(LIE_IN_SIGHT);
    home.bring([toGrave(LIE_IN_SIGHT + 2)], { inHell: [], inCamp: HANDS, areReady: false });
    expect(home.litters).toHaveLength(LIE_IN_SIGHT);
    home.pass(LOOK);
    expect(home.litters).toHaveLength(LIE_IN_SIGHT + 1);
  });
});

describe("a funeral", () => {
  it("takes the dead to their grave, which is filled in after them", () => {
    home.bring([toGrave(0)], { inHell: HANDS, inCamp: [], areReady: true });
    expect(burials.graves.get(0)!.dug).toBeLessThan(1);
    until(() => stanceOf("dead0") !== null);
    expect(isDug(0)).toBe(false);
    const dead = whole(until(() => stanceOf("dead0") === null && filledOf(0) > 0), "dead0");
    expect(jumps(dead)).toBeLessThan(JUMP);
    expect(apart(dead.at(-1)!, graveOf(0))).toBeLessThan(0.4);
    expect(home.litters).toEqual([]);
    until(isOver);
    expect(burials.graves.size).toBe(0);
    until(() => HANDS.every((id) => goings.isInPlace(id)));
  });

  it("has the priest bless them while their bearers stand by, and only then the gravedigger fill the grave; both go back after", () => {
    helpers = { priest: "priest", gravedigger: "digger", carer: null };
    home.bring([toGrave(0)], { inHell: HANDS, inCamp: [], areReady: true });
    until(isBlessing);
    expect(apart(stanceOf("priest")!, graveOf(0))).toBeLessThan(3);
    expect(filledOf(0)).toBe(0);
    expect(home.isBusy("a")).toBe(true);
    until(() => goings.isInPlace("digger") && stanceOf("digger")!.pose.clip === "shovel");
    expect(filledOf(0)).toBeLessThan(0.2);
    until(isOver);
    until(() => isIn("priest", THE_BAND[4]!) && isIn("digger", THE_BAND[5]!));
  });

  it("has something said over each of them once, as the priest begins to bless them, and counts them anew on another day", () => {
    helpers = { priest: "priest", gravedigger: "digger", carer: null };
    home.bring([toGrave(0), toGrave(1)], { inHell: HANDS, inCamp: [], areReady: true });
    until(isBlessing);
    until(() => eulogies.length > 0, 2 * LOOK);
    until(isOver);
    home.bring([toGrave(2)], { inHell: HANDS, inCamp: [], areReady: true });
    until(isOver);
    expect(eulogies).toEqual([["priest", "dead0", 0], ["priest", "dead1", 1], ["priest", "dead2", 0]]);
  });

  it("has whoever set off to come by once the bearers had put the dead down go round them, as they stand by for the blessing", () => {
    helpers = { ...helpers, priest: "priest" };
    const grave = graveOf(0);
    // From one side of the grave to the other, past its foot, where one of the bearers stands.
    const beside = (far: number) => ({ x: grave.x + far, z: grave.z - 1.3, turn: 0 });
    goings.settle({ fighters: [...THE_BAND.slice(0, -1), { ...at("digger", 0), ...beside(6) }, HURT], villagers: [], beds: [BED] }, null);
    home.bring([toGrave(0)], { inHell: HANDS, inCamp: [], areReady: true });
    until(() => stanceOf("dead0") !== null && apart(stanceOf("dead0")!, grave) < 8);
    goings.send("digger", { ...beside(-6), doing: "stand" });
    const looks = until(() => goings.isInPlace("digger"));
    const near = looks.flatMap((look) => ["a", "b"].map((id) => apart(look.get(id)!, look.get("digger")!)));
    expect(Math.min(...near)).toBeGreaterThan(0.4);
  });

  it("has whoever comes next go to their grave while those before them are still at theirs, with the priest there before each of them and never out of the cemetery between two", () => {
    helpers = { priest: "priest", gravedigger: "digger", carer: null };
    home.bring([toGrave(0), toGrave(1)], { inHell: HANDS, inCamp: [], areReady: true });
    until(() => apart(stanceOf("priest")!, graveOf(0)) < 3 && goings.isInPlace("priest"));
    expect(stanceOf("dead0") === null || apart(stanceOf("dead0")!, graveOf(0)) > 10).toBe(true);
    const looks = until(() => eulogies.length === 2);
    const [first, second] = ["dead0", "dead1"].map((id) => whole(looks, id)) as [Stance[], Stance[]];
    // Their grave is dug as they come to the cemetery: they wait for that alone.
    const waits = second.slice(20).filter((place, index, all) => index > 0 && apart(place, all[index - 1]!) < 0.01 && apart(place, graveOf(1)) > 2);
    expect(waits.length * LOOK).toBeLessThan(3);
    expect(apart(first.at(-1)!, graveOf(0))).toBeLessThan(0.4);
    const theirWay = looks.slice(looks.findIndex((look) => look.get("priest")!.pose.clip === "bless")).map((look) => look.get("priest")!);
    expect(Math.max(...theirWay.map((place) => Math.min(apart(place, graveOf(1)), apart(place, graveOf(0)))))).toBeLessThan(4);
    expect(filledOf(0)).toBe(0);
    until(isOver);
  });

  it("has whoever comes next wait before the cemetery only for a grave on their way to be dug, and those before them to be out of it", () => {
    // Three side by side: the one in the middle can't be dug before the others lie in theirs, or its earth is in their way.
    home.bring([toGrave(4), toGrave(3), toGrave(0)], { inHell: [...HANDS, "priest", "digger"], inCamp: [], areReady: true });
    const deadOf = (grave: number) => apart(stanceOf(`dead${grave}`) ?? PLAN.gate, graveOf(grave));
    until(() => deadOf(4) < 0.4 && deadOf(3) < 0.4);
    expect(isDug(0)).toBe(false);
    expect(deadOf(0)).toBeGreaterThan(4);
    until(() => isDug(0));
    expect(deadOf(0)).toBeGreaterThan(4);
    until(isOver);
  });

  it("goes round what has come to stand on the rest of its way while it waited", () => {
    home.bring([toGrave(0), toGrave(1), toGrave(2)], { inHell: [...HANDS, "priest", "digger"], inCamp: [], areReady: true });
    until(() => stanceOf("dead2") !== null);
    const { way, waitsAt } = wayToGrave(PLAN, graveOf(2), [], 0);
    const ahead = way.at(waitsAt! - 2.2);
    expect(way.nearest(stanceOf("dead2")!)).toBeLessThan(waitsAt! - 5);
    inTheWay = [{ from: ahead, to: ahead, clear: 0.6 }];
    const looks: Stance[] = [];
    until(() => {
      const dead = stanceOf("dead2");
      if (dead) looks.push(dead);
      return isOver();
    });
    expect(Math.min(...looks.map((place) => apart(place, ahead)))).toBeGreaterThan(0.55);
    expect(jumps(looks)).toBeLessThan(JUMP);
    expect(apart(looks.at(-1)!, graveOf(2))).toBeLessThan(0.5);
  });

  it("has a grave dug for each of the dead while they are on their way, and no other, before the first of them comes to the cemetery", () => {
    helpers = { priest: null, gravedigger: "digger", carer: null };
    expect(burials.graves.size).toBe(0);
    // The one to the right is filled in before anybody is carried past the other.
    home.bring([toGrave(1), toGrave(0)], { inHell: HANDS, inCamp: [], areReady: true });
    until(() => isDug(0) && isDug(1));
    expect([...burials.graves.keys()]).toEqual([1, 0]);
    expect(apart(stanceOf("dead1")!, graveOf(1))).toBeGreaterThan(10);
    until(isOver);
    until(() => isIn("digger", THE_BAND[5]!));
    expect(burials.graves.size).toBe(0);
  });

  it("carries nobody to a grave that isn't dug yet", () => {
    helpers = { priest: null, gravedigger: "digger", carer: null };
    goings.send("digger", { x: 60, z: -2, turn: 0, doing: "stand" });
    until(() => goings.isInPlace("digger"));
    home.bring([toGrave(0)], { inHell: HANDS, inCamp: [], areReady: true });
    const looks = until(() => isDug(0));
    const waits = whole(looks, "dead0").at(-1)!;
    expect(apart(waits, graveOf(0))).toBeGreaterThan(4);
    until(isOver);
  });

  it("leaves the dead to be seen in their grave until earth covers them", () => {
    home.bring([toGrave(0)], { inHell: HANDS, inCamp: [], areReady: true });
    until(() => filledOf(0) > 0);
    const lies = stanceOf("dead0")!;
    const [litter] = home.litters;
    expect([litter!.carries, litter!.sunk > 0.5]).toEqual(["dead0", true]);
    until(() => filledOf(0) > 3);
    expect(stanceOf("dead0")).toEqual(lies);
    until(() => stanceOf("dead0") === null);
    expect(isCovered(burials.graves.get(0)!)).toBe(true);
  });

  it("has whoever looks after the wounded make room for the stretcher, and kneel by the bed only once it stands there", () => {
    const kneels: Placement = { ...at("a", 0, "tend"), x: BED.x + 0.95, z: BED.z - 0.35, turn: -90 };
    helpers = { priest: null, gravedigger: null, carer: "a" };
    goings.settle({ fighters: [kneels, ...THE_BAND.slice(1), HURT], villagers: [], beds: [BED] }, null);
    home.bring([toBed], { inHell: ["b", "c"], inCamp: [], areReady: true });
    until(() => home.litters.some(({ at: middle }) => apart(middle, BED) < 1));
    expect(apart(stanceOf("a")!, kneels)).toBeGreaterThan(1);
    expect(stanceOf("a")!.pose.clip).not.toBe(POSES.tend.clip);
    until(isOver);
    until(() => isIn("a", kneels));
  });

  it("has the gravedigger wait by the grave furthest to the left, out of the way of those who carry", () => {
    helpers = { priest: "priest", gravedigger: "digger", carer: null };
    home.bring([toGrave(0), toGrave(1)], { inHell: HANDS, inCamp: [], areReady: true });
    const looks = until(isBlessing);
    expect(apart(stanceOf("digger")!, graveOf(1))).toBeLessThan(2.2);
    const nearBearers = [...looks, ...until(() => !home.isBusy("a")), ...until(() => !home.isBusy("c"))].map((look) => Math.min(...HANDS.flatMap((id) => look.get(id) ?? []).map((bearer) => apart(bearer, look.get("digger")!))));
    expect(Math.min(...nearBearers)).toBeGreaterThan(0.6);
  });

  it("sends two of those about the camp up to the gate first, when somebody dies before the player's eyes, who lies there meanwhile", () => {
    home.bring([toGrave(0)], { inHell: [], inCamp: HANDS, areReady: false });
    const lies = stanceOf("dead0")!;
    const looks = until(() => home.litters[0]!.held > 0);
    expect(apart(looks[0]!.get("a")!, THE_BAND[0]!)).toBeLessThan(JUMP);
    expect(looks.at(-1)!.get("dead0")).toMatchObject({ x: lies.x, z: lies.z });
    const onward = until(isOver);
    for (const id of ["a", "b"]) expect(jumps(whole([...looks, ...onward], id))).toBeLessThan(JUMP);
  });

  it("is called off for one who is brought back to life, and those who carried them walk back from where they are", () => {
    home.bring([toGrave(0), toGrave(1)], { inHell: HANDS, inCamp: [], areReady: true });
    const looks = until(() => home.litters.length === 2);
    home.keepOnly((brought) => brought.id !== "dead0", () => true);
    expect([...burials.graves.keys()]).toEqual([1]);
    expect([home.isBusy("a"), home.isBusy("c")]).toEqual([false, true]);
    const onward = [...until(isOver), ...until(() => isIn("a", THE_BAND[0]!) && isIn("b", THE_BAND[1]!))];
    for (const id of ["a", "b"]) expect(jumps(whole([...looks, ...onward], id))).toBeLessThan(JUMP);
  });

  it("goes on by the two who carry when another is no longer brought, also where one of them looks after the wounded by now", () => {
    home.bring([toGrave(0), toGrave(1)], { inHell: [], inCamp: HANDS, areReady: false });
    until(() => apart(stanceOf("c")!, THE_BAND[2]!) > 1);
    helpers = { priest: null, gravedigger: null, carer: "c" };
    home.keepOnly((brought) => brought.id !== "dead0", () => true);
    const looks = [...until(() => home.litters.some(({ held }) => held > 0)), ...until(isOver)];
    expect(jumps(whole(looks, "c"))).toBeLessThan(JUMP);
  });

  it("is called off when a bearer can't go on", () => {
    home.bring([toGrave(0)], { inHell: HANDS, inCamp: [], areReady: true });
    until(() => home.litters.length > 0);
    home.keepOnly(() => true, (id) => id !== "b");
    expect([home.isGoingOn, burials.graves.size]).toEqual([false, 0]);
  });

  it("can all be over at once", () => {
    home.bring([toBed, toGrave(0)], { inHell: HANDS, inCamp: [], areReady: true });
    until(() => home.litters.length === 2);
    home.end();
    expect([home.isGoingOn, home.litters, isIn("hurt", BED), isIn("a", THE_BAND[0]!)]).toEqual([false, [], true, true]);
  });

  it("has whoever helps there be where they belong as well once all is over, however the camp tells who that is", () => {
    helpers = new class implements Helpers {
      readonly priest = null;
      readonly carer = null;
      get gravedigger() {
        return "digger";
      }
    }();
    const [own] = THE_BAND.filter(({ id }) => id === "digger");
    home.bring([toGrave(0)], { inHell: HANDS, inCamp: [], areReady: true });
    until(() => !isIn("digger", own!));
    home.end();
    expect(isIn("digger", own!)).toBe(true);
  });
});

describe("somebody falling off the stretcher on the way", () => {
  /** Where somebody lies on the ground beside the road, and where the bearers are at every look, from when they fall until they are taken up again. */
  const lostOf = (looks: readonly ReadonlyMap<string, Stance | null>[], id: string) => looks.filter((look) => look.get(id)?.pose.raised === 0);

  beforeEach(() => {
    drolleries = [DROLLERIES.fallsOff];
    bearers.settle([TENT]);
  });

  it("goes unnoticed for a way, and then they come back, take them up again and bury them as they would have", () => {
    home.bring([toGrave(0)], { inHell: HANDS, inCamp: [], areReady: true });
    const looks = until(isOver);
    const lost = lostOf(looks, "dead0");
    expect(lost.length * LOOK).toBeGreaterThan(5);
    expect(jumps(whole(lost, "dead0"))).toBe(0);
    const away = lost.map((look) => apart(look.get("a")!, look.get("dead0")!));
    expect(Math.max(...away)).toBeGreaterThan(5);
    expect(away.at(-1)).toBeLessThan(2);
    for (const id of ["a", "b"]) expect(jumps(whole(looks, id))).toBeLessThan(JUMP);
    expect(apart(whole(looks, "dead0").at(-1)!, graveOf(0))).toBeLessThan(0.4);
  });

  it("happens to the last of the dead alone, never to the wounded, and nobody is sent after them before it is over", () => {
    home.bring([toGrave(1), toGrave(0)], { inHell: HANDS, inCamp: [], areReady: true });
    const looks = until(isOver);
    expect([lostOf(looks, "dead1").length, lostOf(looks, "dead0").length > 0]).toEqual([0, true]);
    home.bring([toBed], { inHell: HANDS, inCamp: [], areReady: true });
    const onTheWay = until(isOver).filter((look) => look.get("hurt"));
    expect(lostOf(onTheWay, "hurt")).toEqual([]);
  });

  it("happens to one alone, also where another is brought after them once they have fallen, but again to somebody who falls after all that is over", () => {
    home.bring([toGrave(0)], { inHell: ["a", "b"], inCamp: [], areReady: true });
    until(() => stanceOf("dead0")?.pose.raised === 0);
    home.bring([toGrave(1)], { inHell: [], inCamp: ["c", "d"], areReady: false });
    const looks = until(isOver);
    expect(whole(looks, "dead1").length).toBeGreaterThan(0);
    expect(lostOf(looks, "dead1").length).toBe(0);
    home.bring([{ ...toGrave(2), id: "dead1" }], { inHell: ["a", "b"], inCamp: [], areReady: true });
    expect(lostOf(until(isOver), "dead1").length).toBeGreaterThan(0);
  });

  it("never happens where nothing distracts those who carry them", () => {
    bearers.settle([]);
    home.bring([toGrave(0)], { inHell: HANDS, inCamp: [], areReady: true });
    expect(lostOf(until(isOver), "dead0")).toEqual([]);
  });

  it("happens by all there is to stare at, not always the same, and only to those who go near enough to it", () => {
    const lostBy = (id: string) => {
      home.bring([{ ...toGrave(0), id }], { inHell: HANDS, inCamp: [], areReady: true });
      until(() => stanceOf(id)?.pose.raised === 0);
      const { x, z } = stanceOf(id)!;
      home.end();
      return x < -4 ? "tent" : z > 3 ? "heap" : "elsewhere";
    };
    const heap: Bearer = { id: "heap", components: { distracts: { from: 8 } }, standing: () => ({ x: 3.9, z: 2.4, turn: 0 }) };
    const farOff: Bearer = { id: "farOff", components: { distracts: { from: 3 } }, standing: () => ({ x: 10, z: -8, turn: 0 }) };
    bearers.settle([TENT, heap, farOff]);
    expect(new Set(["one", "two", "three", "four", "five", "six"].map(lostBy))).toEqual(new Set(["tent", "heap"]));
  });

  it("has whoever comes by go round them", () => {
    home.bring([toGrave(0)], { inHell: HANDS, inCamp: [], areReady: true });
    until(() => stanceOf("dead0")?.pose.raised === 0);
    const lies = stanceOf("dead0")!;
    const beside = (far: number) => ({ x: lies.x, z: lies.z + far, turn: 0 });
    goings.settle({ fighters: [...THE_BAND.slice(0, -1), { ...at("digger", 0), ...beside(3) }, HURT], villagers: [], beds: [BED] }, null);
    goings.send("digger", { ...beside(-3), doing: "stand" });
    const near = until(() => goings.isInPlace("digger")).map((look) => apart(look.get("digger")!, lies));
    expect(Math.min(...near)).toBeGreaterThan(0.45);
  });
});

describe("the dead being tipped into their grave", () => {
  it("happens to all of them after their blessing, while the drollery is there, in place of the ropes", () => {
    drolleries = [DROLLERIES.tippedIn];
    helpers = { priest: "priest", gravedigger: "digger", carer: null };
    home.bring([toGrave(0), toGrave(1)], { inHell: HANDS, inCamp: [], areReady: true });
    for (const grave of [0, 1]) {
      until(() => isBlessing() && eulogies.length === grave + 1);
      const { front } = litterOf(`dead${grave}`);
      expect([litterOf(`dead${grave}`).held, stanceOf(front!)!.pose.clip]).toEqual([1, "bear-facing"]);
      // Clear of the stretcher beside the grave, and of the next grave.
      expect(apart(stanceOf("priest")!, litterOf(`dead${grave}`).at)).toBeGreaterThan(0.7);
      expect(until(() => stanceOf(front!)!.pose.clip === "bear-facing-tip").length * LOOK).toBeGreaterThan(5);
      until(() => litterOf(`dead${grave}`).held === 0);
      expect(litterOf(`dead${grave}`)).toMatchObject({ roped: 0, tips: { rider: { loose: 1 } } });
      expect(apart(stanceOf(`dead${grave}`)!, graveOf(grave))).toBeLessThan(0.4);
    }
    until(isOver);
  });
});
