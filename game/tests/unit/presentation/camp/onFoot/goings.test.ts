import { describe, expect, it } from "vitest";
import type { Room } from "../../../../../src/presentation/battle/room/room";
import { between, roundRoom } from "../../../../../src/presentation/battle/room/room";
import { inPlace } from "../../../../../src/presentation/camp/onFoot/going/goer";
import type { Paths } from "../../../../../src/presentation/camp/onFoot/goings";
import { Goings } from "../../../../../src/presentation/camp/onFoot/goings";
import { bedRoom } from "../../../../../src/presentation/camp/onFoot/inTheWay";
import { beforeLadder, highUp, LADDER_MOVES } from "../../../../../src/presentation/camp/onFoot/ladders";
import type { Gait } from "../../../../../src/presentation/camp/onFoot/rooms";
import { roomThere, STROLL } from "../../../../../src/presentation/camp/onFoot/rooms";
import { isLow, isLying } from "../../../../../src/presentation/camp/onFoot/upAndDown";
import { LOOKS } from "../../../../../src/presentation/camp/onFoot/takingTurns";
import type { Obstacle } from "../../../../../src/presentation/camp/onFoot/wayRound";
import { apart, distanceTo } from "../../../../../src/presentation/camp/onFoot/wayRound";
import type { Placement } from "../../../../../src/presentation/camp/road/arrangeBand";
import type { Doing } from "../../../../../src/presentation/camp/road/gathering";
import { besideOf } from "../../../../../src/presentation/camp/road/ground";
import { POSES } from "../../../../../src/presentation/camp/road/poses";
import type { Pose } from "../../../../../src/presentation/camp/road/poses";
import { glideAlong } from "../../../../../src/presentation/figures/footwork";

const LOOK = 0.05;
/** Longer than anybody here needs to get anywhere, in seconds. */
const LONG = 40;
/** Farther than anybody gets from one look to the next, in metres: more is a jump. */
const JUMP = 0.15;
/** Whoever is called elsewhere as they walk gets no further than this before they turn off, in metres. */
const WALKS_ON = 1;
/** The room everybody here takes, and how near two of them may come to each other, in metres: nearer than that they stand in each other. */
const SLIM = roundRoom(0.22, 1.8);
const NEAREST = 0.4;
const COMES_IN = { x: 0, z: -8 };
const BED = { x: -6, z: 0, turn: 0 };
/** A long table between the bed and the seats. */
const TABLE = roundRoom(0.4, 0.8).map((slice) => ({ ...slice, from: { x: -3, z: -2 }, to: { x: -3, z: 2 } }));

const radians = (turn: number) => ((180 - turn) * Math.PI) / 180;
const at = (id: string, doing: Doing, x: number, z: number, turn = 0): Placement => ({ id, doing, x, z, turn });
const lying = (id: string, bed = BED): Placement => at(id, "lie", bed.x, bed.z, bed.turn);

function camp(paths: Partial<Paths> = {}): Goings {
  return new Goings({
    walker: (_id, from, way, { gait: { rounds }, turn, past }) => [glideAlong({ x: from.x, z: from.z, heading: radians(from.turn) }, way, { rounds, heading: radians(turn), past })],
    hasReady: () => true,
    rooms: () => SLIM,
    things: () => [],
    ...paths,
  });
}

/** Lets time pass and says how these were at every look. */
function watch(goings: Goings, ids: readonly string[], seconds = LONG) {
  const looks = Array.from({ length: seconds / LOOK }, () => {
    goings.pass(LOOK);
    return ids.map((id) => goings.stanceOf(id)!);
  });
  return { looks, of: (id: string) => looks.map((all) => all[ids.indexOf(id)]!) };
}
const jumps = (stances: readonly { readonly x: number; readonly z: number }[]) => Math.max(0, ...stances.slice(1).map((stance, index) => apart(stance, stances[index]!)));

describe("going to another place in the camp", () => {
  it("has everybody where they belong at once when nobody looks on", () => {
    const goings = camp();
    goings.settle({ villagers: [], fighters: [at("a", "stand", 2, 0), lying("b")], beds: [BED] }, null);
    expect(goings.stanceOf("a")).toMatchObject({ x: 2, z: 0 });
    expect(isLying(goings.stanceOf("b")!.pose)).toBe(true);
    goings.settle({ villagers: [], fighters: [at("a", "stand", 2, 0), at("b", "sit", 3, 3)], beds: [BED] }, null);
    expect(goings.stanceOf("b")).toMatchObject({ x: 3, z: 3 });
    expect(goings.isOnTheMove("b")).toBe(false);
  });

  it("has somebody wait elsewhere at once, on foot from there once they are sent back", () => {
    const goings = camp();
    goings.settle({ villagers: [], fighters: [at("a", "stand", 2, 0), at("b", "stand", 4, 0)], beds: [] }, null);
    expect(goings.walkers).toHaveLength(0);
    goings.waitAt("a", { x: 2, z: 9, turn: 180, doing: "stand" });
    expect(goings.stanceOf("a")).toMatchObject({ x: 2, z: 9, turn: 180 });
    expect(goings.ownPlaceOf("a")).toMatchObject({ x: 2, z: 0 });
    expect(goings.walkers).toHaveLength(0);
    goings.send("a", null);
    goings.pass(LOOK);
    expect(goings.walkers).toHaveLength(1);
    expect(jumps(watch(goings, ["a"]).of("a"))).toBeLessThan(JUMP);
    expect(goings.stanceOf("a")).toMatchObject({ x: expect.closeTo(2, 1), z: expect.closeTo(0, 1) });
    expect(goings.walkers).toHaveLength(0);
  });

  it("has somebody go at the pace they are told, and as usual after that", () => {
    const asked: Gait[] = [];
    const goings = camp({
      walker: (_id, from, way, { gait, turn, past }) => {
        asked.push(gait);
        return [glideAlong({ x: from.x, z: from.z, heading: radians(from.turn) }, way, { rounds: gait.rounds, heading: radians(turn), past })];
      },
    });
    goings.settle({ villagers: [], fighters: [at("a", "stand", 0, 0)], beds: [] }, null);
    goings.send("a", { x: 0, z: 5, turn: 0, doing: "stand", rounds: 0.5 });
    watch(goings, ["a"]);
    goings.send("a", null);
    watch(goings, ["a"]);
    expect(asked[0]).toEqual({ ...STROLL, rounds: 0.5 });
    expect(asked.at(-1)).toEqual(STROLL);
  });

  it("finds the first place where nobody and nothing is in the way, or none", () => {
    const goings = camp({ rooms: (_id, _poses, but) => (but ? roundRoom(0.1, 1.8) : SLIM), things: () => [roundRoom(0.5, 1.8).map((slice) => ({ ...slice, from: { x: 0, z: 0 }, to: { x: 0, z: 0 } }))] });
    goings.settle({ villagers: [], fighters: [at("a", "stand", 9, 0), at("b", "stand", 2, 0)], beds: [] }, null);
    const places = [0, 0.75, 2, 3].map((x) => ({ x, z: 0, turn: 0 }));
    expect(goings.firstClear("a", places, POSES.stand)).toEqual(places[3]);
    // Whoever is to touch it with their hands comes nearer.
    expect(goings.firstClear("a", places, POSES.stand, "hands")).toEqual(places[1]);
    expect(goings.firstClear("a", places.slice(0, 3), POSES.stand)).toBeNull();
  });

  it("finds a place to stay at where there is room to turn round and go again, off where others belong who are elsewhere, or else one that is clear for now", () => {
    // They take little room as they stand there, and a stride's as they turn.
    const strides = (_id: string, [pose]: readonly Pose[]) => (pose?.holds ? SLIM : roundRoom(0.6, 1.8));
    const goings = camp({ rooms: strides });
    goings.settle({ villagers: [], fighters: [at("a", "stand", 0, 0), at("b", "stand", 5, 0), at("c", "stand", 9, 0)], beds: [] }, null);
    goings.waitAt("b", { x: 5, z: 9, turn: 0, doing: "stand" });
    const places = [8.4, 5, 5.6, 7].map((x) => ({ x, z: 0, turn: 0 }));
    expect(goings.firstClear("a", places, POSES.stand)).toEqual(places[0]);
    expect(goings.firstToStayAt("a", places, POSES.stand)).toEqual(places[3]);
    expect(goings.firstToStayAt("a", places.slice(0, 3), POSES.stand)).toEqual(places[0]);
    expect(goings.firstToStayAt("a", [{ x: 9, z: 0, turn: 0 }], POSES.stand)).toBeNull();
  });

  it("lets another go first who is about to leave a passage and stands in the way until then", () => {
    const wall = (x: number) => roundRoom(0.2, 1.8).map((slice) => ({ ...slice, from: { x, z: -15 }, to: { x, z: 6 } }));
    const goings = camp({ things: () => [wall(-0.8), wall(0.8)] });
    const settle = (goesOn: boolean) => goings.settle({ villagers: [], fighters: [at("behind", "stand", 0, goesOn ? 9 : 1), at("ahead", "stand", goesOn ? 4 : 0, goesOn ? 9 : 3)], beds: [] }, goesOn ? COMES_IN : null);
    settle(false);
    settle(true);
    const { looks, of } = watch(goings, ["behind", "ahead"]);
    const leaves = (id: string) => of(id).findIndex((stance) => apart(stance, of(id)[0]!) > 0.1);
    expect(leaves("ahead")).toBeLessThan(leaves("behind"));
    expect(Math.min(...looks.map(([behind, ahead]) => between(roomThere(SLIM, behind!), roomThere(SLIM, ahead!))))).toBeGreaterThan(0);
    for (const id of ["behind", "ahead"]) expect(goings.isInPlace(id)).toBe(true);
  });

  it("has whoever is healed get up from their bed, walk round what is in the way to their place, and only there do what is done there", () => {
    const goings = camp({ things: () => [TABLE] });
    goings.settle({ villagers: [], fighters: [lying("b")], beds: [BED] }, null);
    goings.settle({ villagers: [], fighters: [at("b", "sit", 1, 0, 90)], beds: [BED] }, COMES_IN);
    expect(isLying(goings.stanceOf("b")!.pose)).toBe(true);
    const seen = watch(goings, ["b"]).of("b");
    expect(jumps(seen)).toBeLessThan(JUMP);
    const [first, last] = [seen[0]!, seen.at(-1)!];
    expect(apart(first, BED)).toBeLessThan(0.1);
    expect(last).toMatchObject({ x: 1, z: 0, turn: 90, pose: { clip: "sit", raised: 0 } });
    expect(Math.min(...seen.map((stance) => between(roomThere(SLIM, stance), TABLE)))).toBeGreaterThan(-0.01);
    // Down from the bed before the first step, and seated only at the end.
    const walks = seen.filter((stance) => apart(stance, BED) > 1 && apart(stance, last) > 0.6);
    expect(walks.length).toBeGreaterThan(0);
    for (const { pose } of walks) expect([pose.raised, isLow(pose), isLying(pose)]).toEqual([0, false, false]);
    expect(goings.isOnTheMove("b")).toBe(false);
  });

  it("has whoever is healed sit up at once, and get out on the side where nobody kneels by them any more than they must", () => {
    for (const side of [1, -1]) {
      const goings = camp();
      const carer = at("c", "tend", BED.x + side * 0.95, 0, side * 90);
      goings.settle({ villagers: [], fighters: [carer, lying("b")], beds: [BED] }, null);
      goings.settle({ villagers: [], fighters: [at("c", "stand", side * 20, 3), at("b", "stand", side * 20, 5)], beds: [BED] }, COMES_IN);
      const { of, looks } = watch(goings, ["b", "c"]);
      expect(of("b").findIndex(({ pose }) => !isLying(pose)) * LOOK).toBeLessThan(0.5);
      const stood = of("b").find(({ pose }) => pose.raised === 0)!;
      expect((stood.x - BED.x) * side).toBeLessThan(0);
      expect(Math.min(...looks.map(([b, c]) => apart(b!, c!)))).toBeGreaterThan(NEAREST);
    }
  });

  it("puts no bed down on whoever is to lie in it, but once they have made room for it", () => {
    const goings = camp();
    goings.settle({ villagers: [], fighters: [at("a", "tend", BED.x + 0.3, 0.3)], beds: [] }, null);
    goings.settle({ villagers: [], fighters: [lying("a")], beds: [BED] }, COMES_IN);
    const looks = Array.from({ length: LONG / LOOK }, () => {
      goings.pass(LOOK);
      return { isOut: goings.bedsOut.length > 0, stance: goings.stanceOf("a")! };
    });
    const out = looks.findIndex(({ isOut }) => isOut);
    expect(out).toBeGreaterThan(0);
    expect(between(roomThere(SLIM, looks[out]!.stance), bedRoom(BED))).toBeGreaterThan(-0.01);
    expect(looks.slice(out).every(({ isOut }) => isOut)).toBe(true);
    expect(looks.at(-1)!.stance).toMatchObject({ ...BED, pose: { clip: "lie" } });
  });

  it("has nobody walk into whoever has come to their bed and is only just getting into it", () => {
    for (let later = 0; later < 4; later += 0.25) {
      const goings = camp();
      const people = (a: Placement, z: number) => ({ villagers: [], fighters: [a, at("b", "stand", BED.x + 0.85, z)], beds: [BED] });
      goings.settle(people(at("a", "stand", 0, 0), -6), null);
      goings.settle(people(lying("a"), -6), COMES_IN);
      watch(goings, ["a"], later);
      goings.settle(people(lying("a"), 6), COMES_IN);
      const { looks } = watch(goings, ["a", "b"]);
      const upright = looks.filter(([a]) => a!.pose.raised === 0);
      expect(Math.min(...upright.map(([a, b]) => apart(a!, b!)))).toBeGreaterThan(NEAREST);
    }
  });

  it("has whoever is healed get out on the side with a way out, though there is as much room to stand on the other and it is nearer", () => {
    // A closed corner on the bed's right, open to nothing but the bed.
    const wall = (from: { x: number; z: number }, to: { x: number; z: number }) => roundRoom(0.1, 1.8).map((slice) => ({ ...slice, from, to }));
    const corner = [[2, -1.4], [2, 1.4]].map(([x, z]) => ({ x: BED.x + x!, z: z! }));
    const things = [wall(corner[0]!, corner[1]!), ...corner.map((end) => wall(end, { x: BED.x + 0.4, z: end.z }))];
    const goings = camp({ things: () => things });
    goings.settle({ villagers: [], fighters: [lying("b")], beds: [BED] }, null);
    goings.settle({ villagers: [], fighters: [at("b", "stand", 3, 0)], beds: [BED] }, COMES_IN);
    const seen = watch(goings, ["b"]).of("b");
    const onFoot = seen.slice(seen.findIndex(({ pose }) => pose.raised === 0 && !isLow(pose)));
    for (const thing of [...things, bedRoom(BED)]) expect(Math.min(...onFoot.map((stance) => between(roomThere(SLIM, stance), thing)))).toBeGreaterThan(-0.01);
    expect(seen.at(-1)).toMatchObject({ x: 3, z: 0 });
  });

  it("has whoever is called away as they lie down in a bed keep clear of it as they leave", () => {
    for (const seconds of [0.5, 1, 1.5, 2, 2.5]) {
      const goings = camp();
      const beside = at("a", "stand", BED.x + 1, 0);
      goings.settle({ villagers: [], fighters: [beside], beds: [BED] }, null);
      goings.settle({ villagers: [], fighters: [lying("a")], beds: [BED] }, COMES_IN);
      watch(goings, ["a"], seconds);
      goings.settle({ villagers: [], fighters: [at("a", "stand", BED.x - 5, 0)], beds: [] }, COMES_IN);
      const seen = watch(goings, ["a"]).of("a");
      const leaves = seen.slice(seen.findLastIndex(({ pose }) => pose.raised > 0 || isLow(pose) || isLying(pose)) + 1);
      expect(Math.min(...leaves.map((stance) => between(roomThere(SLIM, stance), bedRoom(BED))))).toBeGreaterThan(-0.01);
      expect(seen.at(-1)).toMatchObject({ x: BED.x - 5, z: 0 });
    }
  });

  it("has nobody lie down in a bed before whoever lay there has got up from it", () => {
    const goings = camp();
    goings.settle({ villagers: [], fighters: [lying("before"), at("after", "stand", BED.x + 1.5, 0)], beds: [BED] }, null);
    goings.settle({ villagers: [], fighters: [at("before", "stand", 5, 5), lying("after")], beds: [BED] }, COMES_IN);
    const { looks, of } = watch(goings, ["before", "after"]);
    const isAtBed = (id: string, look: number) => apart(of(id)[look]!, BED) < 0.7;
    expect(looks.some((_, look) => isAtBed("before", look) && isAtBed("after", look))).toBe(false);
    expect(isLying(of("after").at(-1)!.pose)).toBe(true);
    expect(of("before").at(-1)).toMatchObject({ x: 5, z: 5 });
  });

  it("has whoever is hurt walk to the bed, get into it from beside it, and lie there", () => {
    const goings = camp();
    goings.settle({ villagers: [], fighters: [at("a", "crouch", 2, 0)], beds: [BED] }, null);
    goings.settle({ villagers: [], fighters: [lying("a")], beds: [BED] }, COMES_IN);
    const seen = watch(goings, ["a"]).of("a");
    expect(jumps(seen)).toBeLessThan(JUMP);
    expect(seen.at(-1)).toMatchObject({ ...BED, pose: { clip: "lie" } });
    const onFoot = seen.filter(({ pose }) => pose.raised === 0);
    expect(apart(onFoot.at(-1)!, BED)).toBeLessThan(0.7);
    expect(apart(onFoot.at(-1)!, BED)).toBeGreaterThan(0.4);
  });

  it("leaves a bed out until whoever lay in it has come to their place", () => {
    const goings = camp();
    goings.settle({ villagers: [], fighters: [lying("b")], beds: [BED] }, null);
    goings.settle({ villagers: [], fighters: [at("b", "stand", 3, 0)], beds: [] }, COMES_IN);
    expect(goings.bedsOut).toEqual([BED]);
    watch(goings, ["b"], 5);
    expect(goings.bedsOut).toEqual([BED]);
    watch(goings, ["b"]);
    expect(goings.bedsOut).toEqual([]);
  });

  it("puts a bed out only once nobody is where it is to stand, and has whoever is on their way there go round it", () => {
    const goings = camp();
    const people = (z: number, x: number) => ({ villagers: [], fighters: [at("a", "stand", 0, z), at("in it", "stand", x, 0)] });
    goings.settle({ ...people(0, BED.x), beds: [] }, null);
    goings.settle({ ...people(9, BED.x), beds: [] }, COMES_IN);
    watch(goings, ["a"], 2);
    const across = { x: 0, z: 6, turn: 90 };
    goings.settle({ ...people(9, 4), beds: [BED, across] }, COMES_IN);
    const looks = Array.from({ length: LONG / LOOK }, () => {
      goings.pass(LOOK);
      return { out: goings.bedsOut, stances: ["a", "in it"].map((id) => goings.stanceOf(id)!) };
    });
    // Until they have turned off to another way they are still to come by there.
    expect(looks[0]!.out).toEqual([]);
    expect(looks[1 / LOOK]!.out).toEqual([across]);
    expect(looks.at(-1)!.out).toEqual([BED, across]);
    for (const { out, stances } of looks) for (const stance of stances) for (const bed of out) expect(between(roomThere(SLIM, stance), bedRoom(bed))).toBeGreaterThan(-0.01);
    expect(goings.isInPlace("a")).toBe(true);
  });

  it("puts no bed out before the feet of somebody who walks there until a way round it is found, but once they are past", () => {
    let isReady = true;
    const goings = camp({ hasReady: () => isReady });
    const people = (doing: Doing, z: number, beds: readonly (typeof BED)[]) => ({ villagers: [], fighters: [at("a", doing, 0, z)], beds });
    goings.settle(people("stand", 0, []), null);
    goings.settle(people("stand", 12, []), COMES_IN);
    watch(goings, ["a"], 2);
    // They are called elsewhere, but what they need for that isn't at hand yet.
    isReady = false;
    const across = { x: 0, z: 5, turn: 90 };
    goings.settle(people("stand", 9, [across]), COMES_IN);
    const looks = Array.from({ length: LONG / LOOK }, () => {
      goings.pass(LOOK);
      return { isOut: goings.bedsOut.length > 0, stance: goings.stanceOf("a")! };
    });
    const out = looks.filter(({ isOut }) => isOut).map(({ stance }) => between(roomThere(SLIM, stance), bedRoom(across)));
    expect(out.length).toBeGreaterThan(0);
    expect(Math.min(...out)).toBeGreaterThan(-0.01);
  });

  it("puts a bed out only once a stretcher still to be carried by there has passed, but at once where it is the stretcher's own", () => {
    const passesBy = (end: number) => Array.from({ length: 80 }, (_, look) => ({ x: Math.min(end, -16 + look * 0.2), z: 0 }));
    for (const [end, isTheirs] of [[4, false], [BED.x, true]] as const) {
      const goings = camp();
      goings.settle({ villagers: [], fighters: [at("a", "stand", 6, 6)], beds: [] }, null);
      goings.giveWayTo("stretcher", [passesBy(end)], SLIM);
      goings.settle({ villagers: [], fighters: [at("a", "stand", 6, 6)], beds: [BED] }, COMES_IN);
      goings.pass(LOOK);
      expect(goings.bedsOut).toEqual(isTheirs ? [BED] : []);
      watch(goings, ["a"], 10);
      expect(goings.bedsOut).toEqual([BED]);
    }
  });

  it.each([0.1, 0.2, 0.3, 0.4])("has whoever is new come in where nobody is who came %d s before them and has hardly set off", (before) => {
    const goings = camp();
    const people = (count: number) => ({ villagers: [], fighters: Array.from({ length: count }, (_, index) => at(`f${index}`, "stand", index, 5)), beds: [] });
    goings.settle(people(0), null);
    goings.settle(people(1), COMES_IN);
    watch(goings, ["f0"], before);
    goings.settle(people(2), COMES_IN);
    const { looks } = watch(goings, ["f0", "f1"]);
    expect(Math.min(...looks.map(([one, other]) => apart(one!, other!)))).toBeGreaterThan(NEAREST);
  });

  it.each([1.5, 1, 0.8])("has whoever is new come in where nobody comes by who goes somewhere already and is %d m away", (away) => {
    // Their moves have to be made ready first, so they wait there for a while.
    let isReady = false;
    const goings = camp({ hasReady: (id) => id !== "n" || isReady });
    const passer = (x: number) => at("a", "stand", x, COMES_IN.z);
    goings.settle({ villagers: [], fighters: [passer(-6)], beds: [] }, null);
    goings.settle({ villagers: [], fighters: [passer(6)], beds: [] }, COMES_IN);
    while (goings.stanceOf("a")!.x < COMES_IN.x - away) goings.pass(LOOK);
    goings.settle({ villagers: [], fighters: [passer(6), at("n", "stand", 0, 5)], beds: [] }, COMES_IN);
    const { looks } = watch(goings, ["a", "n"], 10);
    isReady = true;
    watch(goings, ["n"]);
    expect(Math.min(...looks.map(([one, other]) => apart(one!, other!)))).toBeGreaterThan(NEAREST);
    expect(goings.stanceOf("n")).toMatchObject({ x: expect.closeTo(0, 1), z: expect.closeTo(5, 1) });
  });

  it("has whoever is new come in on foot, and forgets whoever is gone", () => {
    const goings = camp();
    goings.settle({ villagers: [], fighters: [at("a", "stand", 2, 0)], beds: [] }, null);
    goings.settle({ villagers: [], fighters: [at("n", "stand", 0, 0)], beds: [] }, COMES_IN);
    expect(goings.stanceOf("a")).toBeNull();
    expect(goings.stanceOf("n")).toMatchObject(COMES_IN);
    const seen = watch(goings, ["n"]).of("n");
    expect(jumps(seen)).toBeLessThan(JUMP);
    expect(seen.at(-1)).toMatchObject({ x: 0, z: 0 });
  });

  describe("coming in by a way", () => {
    const START = { x: 0, z: 30, turn: 0 };
    const ROAD = [{ x: 0, z: 22 }, { x: 0, z: 14 }];
    const BAND = [at("leader", "stand", 0, 0), at("b", "sit", 3, 1), at("c", "stand", -3, 1), at("stays", "stand", 6, 0)];
    const COMERS = BAND.slice(0, 3).map(({ id }) => id);
    /** Down the road one after another, somewhat aside from each other. */
    const byRoad = (nth: number) => ({ start: { ...START, x: nth }, past: ({ z }: { readonly z: number }) => ROAD.filter((place) => place.z < z).map((place) => ({ ...place, x: nth })) });
    const comingIn = (paths: Partial<Paths> = {}) => {
      const goings = camp(paths);
      goings.settle({ villagers: [], fighters: BAND, beds: [] }, null);
      goings.comeIn(COMERS, byRoad);
      return goings;
    };

    it("has them come one after another, none seen before that, and all of them get to where they belong", () => {
      const goings = comingIn();
      expect([...COMERS.map((id) => goings.stanceOf(id)), goings.isAnybodyToCome]).toEqual([null, null, null, true]);
      expect(goings.stanceOf("stays")).toMatchObject({ x: 6, z: 0 });
      const { looks, of } = watch(goings, BAND.map(({ id }) => id));
      const appears = COMERS.map((id) => of(id).findIndex((stance) => stance !== null));
      expect(appears).toEqual(appears.toSorted((one, other) => one - other));
      expect(new Set(appears).size).toBe(COMERS.length);
      for (const [nth, id] of COMERS.entries()) {
        const seen = of(id).filter((stance) => stance !== null);
        expect(apart(seen[0]!, byRoad(nth).start)).toBeLessThan(JUMP);
        expect(jumps(seen)).toBeLessThan(JUMP);
        // As far as the road's end they keep to it.
        expect(Math.max(...seen.filter(({ z }) => z > 15).map(({ x }) => Math.abs(x - nth)))).toBeLessThan(0.2);
        expect(seen.at(-1)).toMatchObject({ x: BAND[nth]!.x, z: BAND[nth]!.z });
      }
      expect(Math.min(...looks.flatMap((all) => all.flatMap((one, index) => all.slice(index + 1).map((other) => (one && other ? apart(one, other) : Infinity)))))).toBeGreaterThan(NEAREST);
      expect(goings.isAnybodyToCome).toBe(false);
    });

    it("has whoever is given another place on their way go on down the road and only then there", () => {
      const goings = comingIn();
      const before = watch(goings, ["leader"], 6).of("leader").filter((stance) => stance !== null);
      expect(before.at(-1)!.z).toBeGreaterThan(18);
      goings.settle({ villagers: [], fighters: [at("leader", "stand", -8, 2), ...BAND.slice(1)], beds: [] }, COMES_IN);
      const after = watch(goings, ["leader"]).of("leader");
      expect(jumps([before.at(-1)!, ...after])).toBeLessThan(JUMP);
      expect(Math.max(...after.filter(({ z }) => z > 15).map(({ x }) => Math.abs(x)))).toBeLessThan(0.2);
      expect(after.at(-1)).toMatchObject({ x: -8, z: 2 });
    });

    it("has nobody seen who is given another place before they have come", () => {
      const goings = comingIn();
      goings.settle({ villagers: [], fighters: [...BAND.slice(0, 2), at("c", "stand", -8, 2), BAND[3]!], beds: [] }, COMES_IN);
      expect(goings.stanceOf("c")).toBeNull();
      const seen = watch(goings, ["c"]).of("c").filter((stance) => stance !== null);
      expect(apart(seen[0]!, byRoad(2).start)).toBeLessThan(JUMP);
      expect(seen.at(-1)).toMatchObject({ x: -8, z: 2 });
    });

    it("sends nobody before all rooms are known, measured no more than one for a picture", () => {
      const known = new Set<string>();
      const keyOf = (id: string, poses: readonly unknown[]) => JSON.stringify([id, poses]);
      const rooms = Object.assign((id: string, poses: readonly unknown[]) => {
        known.add(keyOf(id, poses));
        return SLIM;
      }, { knows: (id: string, poses: readonly unknown[]) => known.has(keyOf(id, poses)) });
      const goings = comingIn({ rooms });
      const counts = Array.from({ length: 60 }, () => {
        goings.pass(1 / 60);
        return { known: known.size, isSeen: goings.stanceOf("leader") !== null };
      });
      expect(Math.max(...counts.map(({ known: now }, index) => now - (counts[index - 1]?.known ?? 0)))).toBe(1);
      const all = counts.at(-1)!.known;
      expect(counts.filter(({ isSeen }) => isSeen).every(({ known: now }) => now === all)).toBe(true);
      expect(counts.at(-1)!.isSeen).toBe(true);
    });
  });

  it("has whoever is sent elsewhere on their way turn there from close to where they are", () => {
    const goings = camp();
    goings.settle({ villagers: [], fighters: [at("a", "stand", 0, 0)], beds: [BED] }, null);
    goings.settle({ villagers: [], fighters: [lying("a")], beds: [BED] }, COMES_IN);
    const before = watch(goings, ["a"], 3).of("a");
    expect(before.at(-1)!.x).toBeLessThan(-1);
    goings.settle({ villagers: [], fighters: [at("a", "stand", 0, 0)], beds: [BED] }, COMES_IN);
    const after = watch(goings, ["a"]).of("a");
    expect(jumps([before.at(-1)!, ...after])).toBeLessThan(JUMP);
    expect(Math.min(...after.map(({ x }) => x))).toBeGreaterThan(before.at(-1)!.x - WALKS_ON);
    expect(after.at(-1)).toMatchObject({ x: 0, z: 0, pose: { clip: "idle" } });
  });

  it("never has whoever is sent elsewhere again and again on their way stand still on it", () => {
    const goings = camp();
    const sendTo = (x: number) => goings.settle({ villagers: [], fighters: [at("a", "stand", x, 20)], beds: [] }, COMES_IN);
    goings.settle({ villagers: [], fighters: [at("a", "stand", 0, 0)], beds: [] }, null);
    sendTo(0);
    const looks = [...watch(goings, ["a"], 3).of("a")];
    for (let times = 0; times < 30; times += 1) {
      sendTo(times % 7);
      looks.push(...watch(goings, ["a"], 0.05 + (times % 5) * 0.1).of("a"));
    }
    const walked = looks.slice(-60).map((stance, index, all) => (index === 0 ? Infinity : apart(stance, all[index - 1]!)));
    expect(Math.min(...walked)).toBeGreaterThan(0.01);
    watch(goings, ["a"]);
    expect(goings.isInPlace("a")).toBe(true);
  });

  describe("with many ways to try", () => {
    const PICTURE = 1 / 60;
    let tried = 0;
    const walker: Paths["walker"] = function*(_id, from, way, { gait: { rounds }, turn, past }) {
      for (;;) {
        tried += 1;
        yield glideAlong({ x: from.x, z: from.z, heading: radians(from.turn) }, way, { rounds, heading: radians(turn), past });
      }
    };
    /** A fence all the way round a place, so far from it: nobody gets there or away without touching it. */
    const penOf = (x: number, z: number, far: number): Room => {
      const corners = [[-far, -far], [far, -far], [far, far], [-far, far]].map(([across = 0, along = 0]) => ({ x: x + across, z: z + along }));
      return corners.flatMap((from, side) => SLIM.map((slice) => ({ ...slice, from, to: corners[(side + 1) % corners.length]! })));
    };

    it("looks for one from picture to picture, for whoever walks already too, who goes on meanwhile and then takes the best found", () => {
      const goings = camp({ walker, things: () => [penOf(0, 9, 3)] });
      goings.settle({ villagers: [], fighters: [at("a", "stand", 0, 0)], beds: [] }, null);
      goings.settle({ villagers: [], fighters: [at("a", "stand", 9, 0)], beds: [] }, COMES_IN);
      const looks = [...watch(goings, ["a"], 3).of("a")];
      goings.settle({ villagers: [], fighters: [at("a", "stand", 0, 9)], beds: [] }, COMES_IN);
      const counts: number[] = [];
      for (let pictures = 0; pictures < LONG / PICTURE; pictures += 1) {
        tried = 0;
        goings.pass(PICTURE);
        counts.push(tried);
        looks.push(goings.stanceOf("a")!);
      }
      expect(counts.filter((count) => count > 0).length).toBeGreaterThan(10);
      expect(Math.max(...counts)).toBeLessThanOrEqual(2);
      expect(jumps(looks)).toBeLessThan(JUMP);
      expect(looks.at(-1)).toMatchObject({ x: 0, z: 9 });
    });

    it("leaves looking for a way for somebody at leisure as soon as somebody else is called, and waits for no move of theirs", () => {
      const unready = new Set<string>();
      const goings = camp({ walker, things: () => [penOf(0, 9, 3)], hasReady: (id) => !unready.has(id) });
      goings.settle({ villagers: [at("strolls", "stand", 0, 0), at("dawdles", "stand", -9, 0)], fighters: [at("called", "stand", 9, 0)], beds: [] }, null);
      const inThePen = { x: 0, z: 9, turn: 0, doing: "stand" as const };
      goings.moveOn("strolls", { ...inThePen, atLeisure: true });
      for (let picture = 0; picture < 5; picture += 1) goings.pass(PICTURE);
      expect([goings.isAnybodyCalled, goings.isToBeSent("strolls")]).toEqual([false, true]);
      unready.add("dawdles");
      goings.moveOn("dawdles", { x: -9, z: 4, turn: 0, doing: "stand", atLeisure: true });
      goings.send("called", { x: 9, z: 4, turn: 0, doing: "stand" });
      expect(goings.isAnybodyCalled).toBe(true);
      for (let picture = 0; picture < 5; picture += 1) goings.pass(PICTURE);
      expect(["strolls", "dawdles", "called"].map((id) => goings.isToBeSent(id))).toEqual([true, true, false]);
      unready.clear();
      watch(goings, []);
      expect(goings.stanceOf("strolls")).toMatchObject({ x: 0, z: 9 });
      expect(goings.stanceOf("dawdles")).toMatchObject({ x: expect.closeTo(-9, 1), z: expect.closeTo(4, 1) });
    });

    it("waits for no move of somebody at leisure once the camp is laid out anew either, and has them made ready after everybody else's", () => {
      const mayWait = new Set<string>();
      const goings = camp({
        hasReady: (id, _moves, atLeisure) => {
          if (atLeisure) mayWait.add(id);
          return id !== "strolls";
        },
      });
      const villagers = [at("strolls", "stand", 0, 4)];
      goings.settle({ villagers: [at("strolls", "stand", 0, 0)], fighters: [at("called", "stand", 9, 0)], beds: [] }, null);
      goings.moveOn("strolls", { x: 0, z: 4, turn: 0, doing: "stand", atLeisure: true });
      goings.settle({ villagers, fighters: [at("called", "stand", 9, 4)], beds: [] }, COMES_IN);
      goings.pass(PICTURE);
      expect([...mayWait]).toEqual(["strolls"]);
      watch(goings, []);
      expect(["strolls", "called"].map((id) => goings.isToBeSent(id))).toEqual([true, false]);
      // Called somewhere else, they are waited for like anybody.
      goings.settle({ villagers: [at("strolls", "stand", 0, 8)], fighters: [at("called", "stand", 9, 4)], beds: [] }, COMES_IN);
      expect(goings.isAnybodyCalled).toBe(true);
    });

    it("tries the other side of a bed only where it is near there that somebody would touch something", () => {
      const triedWith = (pen: Room) => {
        const goings = camp({ walker, things: () => [pen] });
        goings.settle({ villagers: [], fighters: [at("a", "stand", BED.x, 20)], beds: [BED] }, null);
        tried = 0;
        goings.settle({ villagers: [], fighters: [lying("a")], beds: [BED] }, COMES_IN);
        watch(goings, ["a"]);
        return tried;
      };
      expect(triedWith(penOf(BED.x, 20, 4))).toBeLessThan(triedWith(penOf(BED.x, BED.z, 2)) * 0.7);
    });
  });

  it("gets in and out of bed to its end though sent elsewhere halfway", () => {
    const goings = camp();
    goings.settle({ villagers: [], fighters: [lying("a")], beds: [BED] }, null);
    goings.settle({ villagers: [], fighters: [at("a", "stand", 0, 0)], beds: [BED] }, COMES_IN);
    const before = watch(goings, ["a"], 1.2).of("a");
    expect(before.at(-1)!.pose.raised).toBeGreaterThan(0);
    goings.settle({ villagers: [], fighters: [at("a", "stand", 0, 5)], beds: [BED] }, COMES_IN);
    const after = watch(goings, ["a"]).of("a");
    expect(jumps([before.at(-1)!, ...after])).toBeLessThan(JUMP);
    expect(after.at(-1)).toMatchObject({ x: 0, z: 5 });
  });

  it("has whoever is new high up where nobody can get to there all along, neither walking in nor on the ground on their way out", () => {
    const goings = camp();
    const caged: Placement = { ...at("caged", "sit", 5, 3), high: { over: 1.3, foot: { x: 5.2, z: 3.1 } } };
    goings.settle({ villagers: [], fighters: [at("a", "stand", 2, 0)], beds: [] }, COMES_IN);
    goings.settle({ villagers: [caged], fighters: [at("a", "stand", 2, 0), at("new", "stand", 4, 0)], beds: [] }, COMES_IN);
    const { of } = watch(goings, ["caged", "new"]);
    expect(of("new")[0]!.z).toBeCloseTo(COMES_IN.z, 0);
    for (const stance of of("caged")) expect(stance).toMatchObject({ x: 5, z: 3, hangsOver: { x: 5.2, z: 3.1 }, pose: { clip: POSES.sit.clip, raised: 1.3 } });
    goings.settle({ villagers: [], fighters: [at("a", "stand", 2, 0), at("new", "stand", 4, 0)], beds: [] }, COMES_IN);
    goings.pass(LOOK);
    expect(goings.stanceOf("caged")).toBeNull();
  });

  describe("up a ladder", () => {
    const LADDER = { x: 0, z: 6, turn: 0, rungs: 14, scale: 1 };
    const DOWN = at("a", "stand", 3, 3);
    const UP: Placement = { ...at("a", "keep-watch", 0.3, 3, 90), up: LADDER };
    const settle = (goings: Goings, isUp: boolean, others: readonly Placement[] = [], before: typeof COMES_IN | null = COMES_IN) => goings.settle({ villagers: [], fighters: [isUp ? UP : DOWN, ...others], beds: [] }, before);
    const stepsUp = (stances: readonly { readonly pose: { readonly raised: number } }[]) => Math.max(...stances.slice(1).map(({ pose }, index) => Math.abs(pose.raised - stances[index]!.pose.raised)));

    it("climbs to a place on its loft and comes down again, and is up there at once when nobody looks on", () => {
      const goings = camp();
      settle(goings, true, [], null);
      expect(goings.stanceOf("a")).toMatchObject({ x: UP.x, z: UP.z, loft: LADDER, pose: { clip: "keep-watch", raised: highUp(LADDER) } });
      for (const isUp of [false, true]) {
        settle(goings, isUp);
        const seen = watch(goings, ["a"], 60).of("a");
        expect(jumps(seen)).toBeLessThan(JUMP);
        expect(stepsUp(seen)).toBeLessThan(JUMP);
        // They get off the ground, and onto it, nowhere but at the ladder.
        for (const stance of seen.filter(({ pose }) => pose.raised > 0 && pose.raised < 1)) expect(apart(stance, LADDER)).toBeLessThan(1);
        expect(seen.at(-1)).toMatchObject(isUp ? { x: UP.x, z: UP.z, turn: UP.turn, pose: { clip: "keep-watch", raised: highUp(LADDER) } } : { x: DOWN.x, z: DOWN.z, pose: { clip: "idle", raised: 0, holds: true } });
        expect(goings.isInPlace("a")).toBe(true);
      }
    });

    it.each([4, 7, 10, 13, 16, 19])("goes on up and only then comes down who is called back %i seconds after they were sent", (seconds) => {
      const goings = camp();
      settle(goings, false, [], null);
      settle(goings, true);
      const before = watch(goings, ["a"], seconds).of("a");
      settle(goings, false);
      const seen = [...before, ...watch(goings, ["a"], 60).of("a")];
      expect(jumps(seen)).toBeLessThan(JUMP);
      expect(stepsUp(seen)).toBeLessThan(JUMP);
      expect(seen.at(-1)).toMatchObject({ x: DOWN.x, z: DOWN.z, pose: { clip: "idle", raised: 0 } });
    });

    it("tells of anybody up there until they are down, and has the others keep out of the place before the ladder meanwhile, not from under the loft", () => {
      const goings = camp();
      const [before, under] = [beforeLadder(LADDER), { x: UP.x, z: UP.z }];
      const passes = (z: number, isThere: boolean) => at(`at ${z}`, "stand", isThere ? 4 : -4, z);
      const others = (isThere: boolean) => [passes(before.z, isThere), passes(under.z, isThere)];
      settle(goings, true, others(false), null);
      expect([goings.isAnybodyUp(LADDER, 1), goings.isAnybodyUp({ x: 9, z: 9 }, 1)]).toEqual([true, false]);
      settle(goings, true, others(true));
      const nearest = (id: string, to: { readonly x: number; readonly z: number }) => Math.min(...of(id).map((stance) => apart(stance, to)));
      const { of } = watch(goings, others(true).map(({ id }) => id));
      expect(nearest(`at ${before.z}`, before)).toBeGreaterThan(NEAREST);
      expect(nearest(`at ${under.z}`, under)).toBeLessThan(0.1);
      settle(goings, false, others(true));
      watch(goings, ["a"], 3);
      expect(goings.isAnybodyUp(LADDER, 1)).toBe(true);
      watch(goings, ["a"], 60);
      expect(goings.isAnybodyUp(LADDER, 1)).toBe(false);
    });

    it("sends nobody up before the moves for it are at hand", () => {
      let isReady = false;
      const goings = camp({ hasReady: (_id, moves) => isReady || !moves.some((move) => LADDER_MOVES.includes(move)) });
      settle(goings, false, [], null);
      settle(goings, true);
      expect(jumps(watch(goings, ["a"], 3).of("a"))).toBe(0);
      isReady = true;
      expect(watch(goings, ["a"], 60).of("a").at(-1)!.pose.raised).toBe(highUp(LADDER));
    });
  });

  it("changes what somebody does on the spot without a step", () => {
    const goings = camp();
    goings.settle({ villagers: [], fighters: [at("a", "talk", 2, 0), at("b", "crouch", 5, 0)], beds: [] }, null);
    goings.settle({ villagers: [], fighters: [at("a", "nod", 2, 0), at("b", "stand", 5, 0)], beds: [] }, COMES_IN);
    const { looks, of } = watch(goings, ["a", "b"], 5);
    for (const [a, b] of looks) expect([a!.x, b!.x]).toEqual([2, 5]);
    expect(of("a").at(-1)!.pose.clip).toBe("nod");
    expect(of("b").at(-1)!.pose.clip).toBe("idle");
  });

  it("has people set off one right after another where they are not to keep anybody waiting", () => {
    const lastOff = (paths: Partial<Paths>) => {
      const goings = camp(paths);
      const ids = Array.from({ length: 8 }, (_, index) => `${index}`);
      const settle = (z: number) => goings.settle({ villagers: [], fighters: ids.map((id, index) => at(id, "stand", index * 6, z)), beds: [] }, z > 0 ? COMES_IN : null);
      settle(0);
      settle(8);
      const { of } = watch(goings, ids);
      return Math.max(...ids.map((id) => of(id).findIndex((stance) => apart(stance, of(id)[0]!) > 0.1))) * LOOK;
    };
    expect(lastOff({ apart: 0.05 })).toBeLessThan(lastOff({}) - 0.5);
  });

  it("has nobody move who keeps their place", () => {
    const goings = camp();
    goings.settle({ villagers: [], fighters: [at("a", "talk", 2, 0), lying("b")], beds: [BED] }, null);
    goings.settle({ villagers: [], fighters: [at("a", "talk", 2, 0), at("b", "stand", 3, 3)], beds: [BED] }, COMES_IN);
    watch(goings, ["a", "b"], 0.5);
    expect([goings.isOnTheMove("a"), goings.isOnTheMove("b")]).toEqual([false, true]);
  });

  it("keeps people who go at the same time out of each other's way, and out of the way of those who stay", () => {
    const goings = camp();
    const standing = at("s", "stand", 0, 0);
    const crowd = (side: number) => Array.from({ length: 6 }, (_, index) => at(`f${index}`, "stand", side * 4, index - 2.5));
    goings.settle({ villagers: [], fighters: [standing, ...crowd(-1)], beds: [] }, null);
    goings.settle({ villagers: [], fighters: [standing, ...crowd(1).map((one, index, all) => ({ ...all[all.length - 1 - index]!, id: one.id }))], beds: [] }, COMES_IN);
    const { looks } = watch(goings, ["s", "f0", "f1", "f2", "f3", "f4", "f5"]);
    const gaps = looks.flatMap((all) => all.flatMap((one, index) => all.slice(index + 1).map((other) => apart(one, other))));
    expect(Math.min(...gaps)).toBeGreaterThan(NEAREST);
    for (const { x } of looks.at(-1)!.slice(1)) expect(x).toBe(4);
  });

  it("has whoever is on their way go round what comes to stand in it, from where they are, and nobody else change their way", () => {
    let things: readonly Room[] = [];
    const goings = camp({ things: () => things });
    goings.settle({ villagers: [], fighters: [at("a", "stand", 0, 0), at("b", "stand", 4, 0)], beds: [] }, null);
    goings.settle({ villagers: [], fighters: [at("a", "stand", 0, 9), at("b", "stand", 4, 9)], beds: [] }, COMES_IN);
    const before = watch(goings, ["a"], 3).of("a").at(-1)!;
    expect(before.z).toBeGreaterThan(1);
    const cart = roomThere(SLIM, { x: 0, z: 6, turn: 0 });
    things = [cart];
    goings.standsInTheWay(cart);
    expect([goings.isToBeSent("a"), goings.isToBeSent("b")]).toEqual([true, false]);
    const after = watch(goings, ["a"]).of("a");
    expect(jumps([before, ...after])).toBeLessThan(JUMP);
    expect(Math.min(...after.map((stance) => between(roomThere(SLIM, stance), cart)))).toBeGreaterThan(-0.01);
    expect(goings.isInPlace("a")).toBe(true);
  });

  it("has them go round it at once, though somebody else who is to go hasn't their moves at hand yet", () => {
    let things: readonly Room[] = [];
    const goings = camp({ things: () => things, hasReady: (id, moves) => id !== "b" || !moves.includes("sit") });
    const people = (a: number, b: Placement) => ({ villagers: [], fighters: [at("a", "stand", 0, a), b], beds: [] });
    goings.settle(people(0, at("b", "stand", 4, 0)), null);
    goings.settle(people(9, at("b", "stand", 4, 0)), COMES_IN);
    const before = watch(goings, ["a"], 3).of("a").at(-1)!;
    goings.settle(people(9, at("b", "sit", 4, 9)), COMES_IN);
    const cart = roomThere(SLIM, { x: 0, z: 6, turn: 0 });
    things = [cart];
    goings.standsInTheWay(cart);
    const { of } = watch(goings, ["a", "b"]);
    expect(Math.min(...[before, ...of("a")].map((stance) => between(roomThere(SLIM, stance), cart)))).toBeGreaterThan(-0.01);
    expect([goings.isInPlace("a"), jumps(of("b"))]).toEqual([true, 0]);
  });

  it("has whoever must go round it walk slower where they would meet somebody on their new way", () => {
    const cart = roomThere(SLIM, { x: 0, z: 5, turn: 0 });
    const nearest = [5.5, 5.75, 6, 6.25, 6.5, 7, 8].map((start) => {
      let things: readonly Room[] = [];
      const goings = camp({ things: () => things });
      const people = (a: number, b: number) => ({ villagers: [], fighters: [at("a", "stand", 0, a), at("b", "stand", b, 7)], beds: [] });
      goings.settle(people(0, start), null);
      goings.settle(people(12, -start), COMES_IN);
      watch(goings, ["a", "b"], 2);
      things = [cart];
      goings.standsInTheWay(cart);
      const { looks, of } = watch(goings, ["a", "b"]);
      expect(jumps(of("a"))).toBeLessThan(JUMP);
      expect(goings.isInPlace("a")).toBe(true);
      return Math.min(...looks.map(([a, b]) => apart(a!, b!)));
    });
    expect(Math.min(...nearest)).toBeGreaterThan(NEAREST);
  });

  it("has whoever would walk into something that can't give way go otherwise, and nobody else", () => {
    const people = (z: number) => ({ villagers: [], fighters: [at("a", "stand", 0, z), at("b", "stand", 9, z)], beds: [] });
    const [CROSSING, SECONDS] = [6, 12];
    const setOut = () => {
      const goings = camp();
      goings.settle(people(0), null);
      goings.settle(people(12), COMES_IN);
      watch(goings, ["a"], 2);
      return goings;
    };
    const crossesAfter = watch(setOut(), ["a"]).of("a").findIndex(({ z }) => z > CROSSING) * LOOK;
    const crosses = (seconds: number) => ({ x: seconds - crossesAfter, z: CROSSING });
    const nearest = (goings: Goings) => Math.min(...watch(goings, ["a"], SECONDS).of("a").map((stance, look) => apart(stance, crosses((look + 1) * LOOK))));
    expect(nearest(setOut())).toBeLessThan(NEAREST / 2);
    const goings = setOut();
    const track = Array.from({ length: SECONDS * LOOKS }, (_, look) => crosses(look / LOOKS));
    goings.giveWayTo("stretcher", [track], SLIM);
    goings.cannotGiveWay([track], SLIM);
    expect([goings.isToBeSent("a"), goings.isToBeSent("b")]).toEqual([true, false]);
    expect(nearest(goings)).toBeGreaterThan(NEAREST);
  });

  it("has whoever would meet somebody however they go look again for as long as they would", () => {
    let things: readonly Room[] = [];
    const goings = camp({ things: () => things });
    const people = (z: number) => ({ villagers: [], fighters: [at("a", "stand", 0, z)], beds: [] });
    goings.settle(people(0), null);
    goings.settle(people(30), COMES_IN);
    watch(goings, ["a"], 1);
    // It stays there for good, for all that anybody knows.
    goings.giveWayTo("stretcher", [Array.from({ length: 100 * LOOKS }, () => ({ x: 0, z: 24 }))], SLIM);
    const cart = roomThere(SLIM, { x: 0, z: 4, turn: 0 });
    things = [cart];
    goings.standsInTheWay(cart);
    const timesSent = (seconds: number) => {
      const isSent = Array.from({ length: seconds / LOOK }, () => {
        goings.pass(LOOK);
        return goings.isToBeSent("a");
      });
      return isSent.filter((is, look) => is && !isSent[look - 1]).length;
    };
    watch(goings, ["a"], 2);
    expect(timesSent(6)).toBeGreaterThan(0);
    goings.giveWayTo("stretcher", [], SLIM);
    // They look once more, as they were to, and find their way free.
    expect(timesSent(6)).toBeLessThanOrEqual(1);
    expect(timesSent(3)).toBe(0);
  });

  it("has several who must go round it at once keep clear of the others' new ways, not of the old ones that nobody goes any more", () => {
    // They walk in pairs, and all have to come round the one end of it.
    const cart = [-3, -2.4, -1.8, -1.2, -0.6, 0].flatMap((x) => roomThere(SLIM, { x, z: 9, turn: 0 }));
    const nearest = [2, 3, 4].map((seconds) => {
      let things: readonly Room[] = [];
      const goings = camp({ things: () => things });
      const ids = ["a", "b", "c", "d"];
      const inPairs = (z: number) => ({ villagers: [], fighters: ids.map((id, index) => at(id, "stand", (index % 2) * -0.8, z - Math.floor(index / 2) * 1.6 - (index % 2) * 1.4)), beds: [] });
      goings.settle(inPairs(0), null);
      goings.settle(inPairs(20), COMES_IN);
      watch(goings, ids, seconds);
      things = [cart];
      goings.standsInTheWay(cart);
      const { looks } = watch(goings, ids);
      expect(ids.every((id) => goings.isInPlace(id))).toBe(true);
      return Math.min(...looks.flatMap((all) => all.flatMap((one, index) => all.slice(index + 1).map((other) => apart(one, other)))));
    });
    // Without that they come round it right beside each other, all but touching.
    expect(Math.min(...nearest)).toBeGreaterThan(1.5 * NEAREST);
  });

  it("has whoever comes to it first find a new way before those who walk behind them, whatever order they set off in", () => {
    let things: readonly Room[] = [];
    const goings = camp({ things: () => things });
    // The first of them is asked last.
    const ids = ["last", "middle", "first"];
    const inFile = (z: number) => ({ villagers: [], fighters: ids.map((id, index) => at(id, "stand", 0, z + index * 1.5)), beds: [] });
    goings.settle(inFile(0), null);
    goings.settle(inFile(20), COMES_IN);
    watch(goings, ids, 2);
    const cart = roomThere(SLIM, { x: 0, z: 9, turn: 0 });
    things = [cart];
    goings.standsInTheWay(cart);
    const yetToTurn = () => ids.filter((id) => goings.isToBeSent(id));
    expect(yetToTurn()).toEqual(ids);
    const turned: string[] = [];
    for (let looks = 0; looks < LONG / LOOK && turned.length < ids.length; looks += 1) {
      goings.pass(LOOK);
      turned.push(...ids.filter((id) => !yetToTurn().includes(id) && !turned.includes(id)));
    }
    expect(turned).toEqual(["first", "middle", "last"]);
  });

  it("has whoever is called elsewhere halfway go on as they were until they would meet nobody on their new way", () => {
    const goings = camp();
    const people = (a: { readonly x: number; readonly z: number }, b: number) => ({ villagers: [], fighters: [at("a", "stand", a.x, a.z), at("b", "stand", b, 0)], beds: [] });
    goings.settle(people({ x: 0, z: 0 }, 9), null);
    goings.settle(people({ x: 0, z: 9 }, -9), COMES_IN);
    const [a, b] = watch(goings, ["a", "b"], 2).looks.at(-1)!;
    expect(a!.z).toBeGreaterThan(0.5);
    // Where the other will be once they have walked as far.
    const meets = (b!.x ** 2 - a!.z ** 2) / (2 * b!.x);
    const beyond = { x: 2 * meets, z: -a!.z };
    goings.settle(people(beyond, -9), COMES_IN);
    const { looks, of } = watch(goings, ["a", "b"]);
    expect(Math.min(...looks.map(([one, other]) => apart(one!, other!)))).toBeGreaterThan(NEAREST);
    expect(jumps([a!, ...of("a")])).toBeLessThan(JUMP);
    expect(of("a").at(-1)).toMatchObject(beyond);
  });

  it("has whoever is called elsewhere halfway get to where they were bound first where they find no way in time but through something", () => {
    const [start, bound, elsewhere] = [{ x: 0, z: 0 }, { x: 0, z: 9 }, { x: 6, z: 3 }];
    const pillar = roomThere(roundRoom(0.6, 2), { x: 3, z: 3, turn: 0 });
    // They think of no way round anything as they walk.
    const walker: Paths["walker"] = (_id, from, way, { gait: { rounds }, turn, past }) => {
      const isStanding = [start, bound].some((place) => apart(place, from) < 0.01);
      return [glideAlong({ x: from.x, z: from.z, heading: radians(from.turn) }, isStanding ? way : way.slice(-1), { rounds, heading: radians(turn), past })];
    };
    const goings = camp({ walker, things: () => [pillar] });
    const sendTo = ({ x, z }: typeof start) => goings.settle({ villagers: [], fighters: [at("a", "stand", x, z)], beds: [] }, COMES_IN);
    goings.settle({ villagers: [], fighters: [at("a", "stand", start.x, start.z)], beds: [] }, null);
    sendTo(bound);
    watch(goings, ["a"], 2);
    sendTo(elsewhere);
    const stances = watch(goings, ["a"]).of("a");
    expect(Math.min(...stances.map((stance) => apart(stance, bound)))).toBeLessThan(0.1);
    expect(Math.min(...stances.map((stance) => between(roomThere(SLIM, stance), pillar)))).toBeGreaterThan(-0.01);
    expect(stances.at(-1)).toMatchObject(elsewhere);
  });

  it("has others go round the bed somebody still goes to who was called back, but can't yet be where they are to", () => {
    const goings = camp();
    const home = at("a", "stand", 0, -3);
    const people = (a: Placement, other: number) => ({ villagers: [], fighters: [a, at("other", "stand", other, 0), at("bearer", "stand", 5, 5)] });
    goings.settle({ ...people(home, -12), beds: [] }, null);
    goings.lend("bearer", () => inPlace({ ...home, id: "bearer" }));
    goings.settle({ ...people(lying("a"), -12), beds: [BED] }, COMES_IN);
    watch(goings, ["a"], 2);
    goings.settle({ ...people(home, 3), beds: [] }, COMES_IN);
    const looks = watch(goings, ["a", "other"]);
    expect(isLying(looks.of("a").at(-1)!.pose)).toBe(true);
    expect(goings.bedsOut).toEqual([BED]);
    expect(looks.of("other").at(-1)).toMatchObject({ x: 3, z: 0 });
    expect(Math.min(...looks.of("other").map((stance) => between(roomThere(SLIM, stance), bedRoom(BED))))).toBeGreaterThan(-0.01);
    goings.giveBack("bearer");
    expect(watch(goings, ["a"]).of("a").at(-1)).toMatchObject({ x: 0, z: -3 });
    expect(goings.bedsOut).toEqual([]);
  });

  it("sends nobody to a place before whoever stands there has left it, though they don't go about on their own", () => {
    const goings = camp();
    const there = at("bearer", "stand", 5, 0);
    goings.settle({ villagers: [], fighters: [at("a", "stand", 0, 0), at("bearer", "stand", 5, 6)], beds: [] }, null);
    goings.lend("bearer", () => inPlace(there));
    goings.send("a", { x: there.x, z: there.z, turn: 0, doing: "stand" });
    const waits = watch(goings, ["a"], 10).of("a");
    expect(waits.at(-1)).toMatchObject({ x: 0, z: 0 });
    goings.giveBack("bearer");
    const { looks, of } = watch(goings, ["a", "bearer"]);
    expect(Math.min(...looks.map(([a, bearer]) => apart(a!, bearer!)))).toBeGreaterThan(NEAREST);
    expect(of("a").at(-1)).toMatchObject({ x: 5, z: 0 });
  });

  it("has two change places, though each stands where the other is to be", () => {
    const goings = camp();
    const people = (a: number, b: number) => ({ villagers: [], fighters: [at("a", "stand", a, 0), at("b", "stand", b, 0)], beds: [] });
    goings.settle(people(0, 4), null);
    goings.settle(people(4, 0), COMES_IN);
    const { looks } = watch(goings, ["a", "b"]);
    expect(Math.min(...looks.map(([a, b]) => apart(a!, b!)))).toBeGreaterThan(NEAREST);
    expect(looks.at(-1)!.map(({ x }) => x)).toEqual([4, 0]);
  });

  it("has whoever stands right before an edge step straight back from it before they turn round, as turning carries them forward", () => {
    const edge = { from: { x: -5, z: -0.8 }, to: { x: 5, z: -0.8 }, clear: 0.6 };
    const lurching: Paths["walker"] = (_id, from, way, { gait: { rounds }, turn }) => {
      const turnsRound = Math.abs(Math.sin(radians(from.turn) / 2 - Math.atan2(way[0]!.x - from.x, way[0]!.z - from.z) / 2)) > 0.9;
      const ahead = besideOf(from, { x: 0, out: 0.45, turn: 0 });
      return [glideAlong({ x: from.x, z: from.z, heading: radians(from.turn) }, [...(turnsRound ? [ahead] : []), ...way], { rounds, heading: radians(turn) })];
    };
    const leaves = (fences: readonly Obstacle[]) => {
      const goings = camp({ walker: lurching, fences: () => fences });
      goings.settle({ villagers: [], fighters: [at("a", "stand", 0, 0)], beds: [] }, null);
      goings.settle({ villagers: [], fighters: [at("a", "stand", 0, 8, 180)], beds: [] }, COMES_IN);
      const seen = watch(goings, ["a"]).of("a");
      expect(goings.isInPlace("a")).toBe(true);
      expect(jumps(seen)).toBeLessThan(JUMP);
      return seen;
    };
    expect(Math.min(...leaves([]).map(({ z }) => z))).toBeLessThan(-0.4);
    const seen = leaves([edge]);
    expect(Math.min(...seen.map((stance) => distanceTo(edge, stance)))).toBeGreaterThan(edge.clear - 0.1);
    const back = seen.find(({ z }) => z > 0.15)!;
    expect(Math.abs(back.turn)).toBeLessThan(10);
  });

  it("has whoever stands close to a thing step back before they turn round, but not into what is behind them", () => {
    const wide = roundRoom(0.15, 1.8).map((slice) => ({ ...slice, from: { x: -0.4, z: 0 }, to: { x: 0.4, z: 0 } }));
    const across = (z: number) => roundRoom(0.1, 1).map((slice) => ({ ...slice, from: { x: -0.6, z }, to: { x: 0.6, z } }));
    const leaves = (...things: readonly Room[]) => {
      const goings = camp({ rooms: () => wide, things: () => things });
      goings.settle({ villagers: [], fighters: [at("a", "stand", 0, 0)], beds: [] }, null);
      goings.settle({ villagers: [], fighters: [at("a", "stand", 6, 0.3)], beds: [] }, COMES_IN);
      const seen = watch(goings, ["a"]).of("a");
      expect(goings.isInPlace("a")).toBe(true);
      return seen.slice(0, seen.findIndex(({ turn }) => Math.abs(turn) > 10)).at(-1)!.z;
    };
    expect(leaves()).toBeCloseTo(0, 1);
    expect(leaves(across(-0.45), across(1))).toBeCloseTo(0.3, 1);
  });

  it("has whoever knelt before a thing step back from it once they are up, where what they take up would swing into it as they turn", () => {
    const armed: Room = [...SLIM, { band: 2, from: { x: -0.45, z: 0.4 }, to: { x: 0.45, z: 0.4 }, reach: 0.05 }];
    const wall = roundRoom(0.1, 1).map((slice) => ({ ...slice, from: { x: -2, z: -0.65 }, to: { x: 2, z: -0.65 } }));
    const leaves = (...things: readonly Room[]) => {
      const goings = camp({ rooms: (_id, poses) => (poses.some(({ holds }) => holds) ? armed : SLIM), things: () => things });
      goings.settle({ villagers: [], fighters: [at("a", "pray", 0, 0)], beds: [] }, null);
      goings.settle({ villagers: [], fighters: [at("a", "stand", 8, 0.3)], beds: [] }, COMES_IN);
      const seen = watch(goings, ["a"]).of("a");
      expect(goings.isInPlace("a")).toBe(true);
      expect(jumps(seen)).toBeLessThan(JUMP);
      const free = Math.min(...seen.filter(({ pose }) => pose.holds).map((stance) => between(roomThere(armed, stance), wall)));
      return { free, back: seen.slice(0, seen.findIndex(({ turn }) => Math.abs(turn) > 10)).at(-1)!.z };
    };
    const [unhindered, hindered] = [leaves(), leaves(wall)];
    expect(unhindered.back).toBeCloseTo(0, 1);
    expect(unhindered.free).toBeLessThan(0);
    expect(hindered.back).toBeGreaterThan(0.1);
    expect(hindered.free).toBeGreaterThanOrEqual(0);
  });

  it("has whoever is to stand right before a thing turn a step behind that place where turning in it leaves no room, and step up to it straight ahead", () => {
    const wide = roundRoom(0.15, 1.8).map((slice) => ({ ...slice, from: { x: -0.4, z: 0 }, to: { x: 0.4, z: 0 } }));
    const across = roundRoom(0.1, 1).map((slice) => ({ ...slice, from: { x: -0.6, z: -0.3 }, to: { x: 0.6, z: -0.3 } }));
    const comes = (...things: readonly Room[]) => {
      const goings = camp({ rooms: () => wide, things: () => things });
      goings.settle({ villagers: [], fighters: [at("a", "stand", 6, 0.3)], beds: [] }, null);
      goings.settle({ villagers: [], fighters: [at("a", "stand", 0, 0)], beds: [] }, COMES_IN);
      const seen = watch(goings, ["a"]).of("a");
      expect(goings.isInPlace("a")).toBe(true);
      expect(jumps(seen)).toBeLessThan(JUMP);
      return seen[seen.findLastIndex(({ turn }) => Math.abs(turn) > 10) + 1]!.z;
    };
    expect(comes()).toBeCloseTo(0, 1);
    expect(comes(across)).toBeGreaterThan(0.15);
  });

  it("has whoever had their hands full let them come down before they take up what they hold and go", () => {
    const goings = camp();
    const settle = (doing: Doing, x: number) => goings.settle({ villagers: [], fighters: [at("a", doing, x, 0)], beds: [] }, COMES_IN);
    settle("rummage", 0);
    watch(goings, ["a"]);
    settle("rummage", 5);
    const seen = watch(goings, ["a"]).of("a");
    const goes = seen.findIndex(({ x }) => x > 0.01);
    const [holds, isDown] = [seen.findIndex(({ pose }) => pose.holds), seen.findIndex(({ pose }) => pose.clip === POSES.stand.clip)];
    expect(goes - isDown).toBeGreaterThan(5);
    expect(holds).toBeGreaterThanOrEqual(goes - 1);
    expect(seen.at(-1)!.pose.holds).toBe(false);
  });

  it("has whoever makes room for somebody go as if they weren't there yet", () => {
    const goings = camp();
    const settle = (goes: boolean) => goings.settle({ villagers: [], fighters: [at("a", "stand", 0, goes ? 8 : 0), at("b", "stand", goes ? 0 : 6, goes ? 0.3 : 0)], beds: [] }, goes ? COMES_IN : null);
    settle(false);
    settle(true);
    const { of, looks } = watch(goings, ["a", "b"]);
    expect(Math.max(...of("a").map(({ x }) => Math.abs(x)))).toBeLessThan(0.1);
    expect(Math.min(...looks.map(([a, b]) => apart(a!, b!)))).toBeGreaterThan(NEAREST);
    for (const id of ["a", "b"]) expect(goings.isInPlace(id)).toBe(true);
  });

  it("has whoever is sent into something stand right beside it instead", () => {
    const cart = roomThere(SLIM, { x: 5, z: 0, turn: 0 });
    const goings = camp({ things: () => [cart] });
    goings.settle({ villagers: [], fighters: [at("a", "stand", 0, 0)], beds: [] }, null);
    goings.send("a", { x: 5, z: 0, turn: 90, doing: "talk" });
    const stands = watch(goings, ["a"]).of("a").at(-1)!;
    expect(between(roomThere(SLIM, stands), cart)).toBeGreaterThan(0);
    expect(apart(stands, { x: 5, z: 0 })).toBeLessThan(0.6);
    expect(stands.pose.clip).toBe("talk");
    expect(goings.isInPlace("a")).toBe(true);
  });

  it("tells where everybody who is on the move will be, and how much room they take, and nobody else", () => {
    const goings = camp();
    goings.settle({ villagers: [], fighters: [at("a", "stand", 2, 0), at("b", "stand", 4, 0)], beds: [] }, null);
    expect(goings.takesAhead(20)).toEqual([]);
    goings.send("a", { x: 2, z: 6, turn: 0, doing: "stand" });
    expect([goings.isToBeSent("a"), goings.isYetToSetOff("a"), goings.isYetToSetOff("b")]).toEqual([true, true, false]);
    watch(goings, ["a"], 1);
    expect([goings.isToBeSent("a"), goings.isYetToSetOff("a")]).toEqual([false, false]);
    const [track, ...others] = goings.takesAhead(20);
    expect(others).toEqual([]);
    const { of } = watch(goings, ["a"], 2);
    expect(Math.max(...track!.slice(1).map(({ at: place }, look) => apart(place, of("a")[look * 2 + 1]!)))).toBeLessThan(0.05);
    watch(goings, ["a"]);
    expect(goings.takesAhead(20)).toEqual([]);
  });

  it("sends nobody off before everybody who goes has their moves at hand", () => {
    let isReady = false;
    const asked: string[] = [];
    const goings = camp({
      hasReady: (id, moves) => {
        asked.push(...moves);
        return id !== "b" || isReady;
      },
    });
    goings.settle({ villagers: [], fighters: [at("a", "stand", 2, 0), lying("b")], beds: [BED] }, null);
    goings.settle({ villagers: [], fighters: [at("a", "tend", 0, 0), at("b", "sit", 3, 3)], beds: [BED] }, COMES_IN);
    const waiting = watch(goings, ["a", "b"], 2);
    expect([jumps(waiting.of("a")), jumps(waiting.of("b"))]).toEqual([0, 0]);
    expect(asked).toEqual(expect.arrayContaining(["walk", "get-up", POSES.tend.clip, "sit"]));
    isReady = true;
    expect(watch(goings, ["a", "b"]).of("a").at(-1)).toMatchObject({ x: 0, z: 0 });
  });
});
