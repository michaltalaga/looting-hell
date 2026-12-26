import { describe, expect, it } from "vitest";
import { glideAlong } from "../../../../../src/presentation/battle/babylon/footwork";
import { between, roundRoom } from "../../../../../src/presentation/battle/room/room";
import type { Room } from "../../../../../src/presentation/battle/room/room";
import { Goings } from "../../../../../src/presentation/camp/onFoot/goings";
import type { Paths } from "../../../../../src/presentation/camp/onFoot/goings";
import { roomThere } from "../../../../../src/presentation/camp/onFoot/rooms";
import { isLow, isLying } from "../../../../../src/presentation/camp/onFoot/upAndDown";
import { apart } from "../../../../../src/presentation/camp/onFoot/wayRound";
import type { Placement } from "../../../../../src/presentation/camp/road/arrangeBand";
import type { Doing } from "../../../../../src/presentation/camp/road/gathering";

const LOOK = 0.05;
/** Longer than anybody here needs to get anywhere, in seconds. */
const LONG = 40;
/** Farther than anybody gets from one look to the next, in metres: more is a jump. */
const JUMP = 0.15;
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
    walker: (_id, from, way, { rounds, turn, past }) => [glideAlong({ x: from.x, z: from.z, heading: radians(from.turn) }, way, { rounds, heading: radians(turn), past })],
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

  it("has whoever is sent elsewhere on their way turn there from where they are", () => {
    const goings = camp();
    goings.settle({ villagers: [], fighters: [at("a", "stand", 0, 0)], beds: [BED] }, null);
    goings.settle({ villagers: [], fighters: [lying("a")], beds: [BED] }, COMES_IN);
    const before = watch(goings, ["a"], 3).of("a");
    expect(before.at(-1)!.x).toBeLessThan(-1);
    goings.settle({ villagers: [], fighters: [at("a", "stand", 0, 0)], beds: [BED] }, COMES_IN);
    const after = watch(goings, ["a"]).of("a");
    expect(jumps([before.at(-1)!, ...after])).toBeLessThan(JUMP);
    expect(Math.min(...after.map(({ x }) => x))).toBeGreaterThan(before.at(-1)!.x - JUMP);
    expect(after.at(-1)).toMatchObject({ x: 0, z: 0, pose: { clip: "idle" } });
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

  it("changes what somebody does on the spot without a step", () => {
    const goings = camp();
    goings.settle({ villagers: [], fighters: [at("a", "talk", 2, 0), at("b", "crouch", 5, 0)], beds: [] }, null);
    goings.settle({ villagers: [], fighters: [at("a", "nod", 2, 0), at("b", "stand", 5, 0)], beds: [] }, COMES_IN);
    const { looks, of } = watch(goings, ["a", "b"], 5);
    for (const [a, b] of looks) expect([a!.x, b!.x]).toEqual([2, 5]);
    expect(of("a").at(-1)!.pose.clip).toBe("nod");
    expect(of("b").at(-1)!.pose.clip).toBe("idle");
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

  it("tells where everybody who is on the move will be, and how much room they take, and nobody else", () => {
    const goings = camp();
    goings.settle({ villagers: [], fighters: [at("a", "stand", 2, 0), at("b", "stand", 4, 0)], beds: [] }, null);
    expect(goings.takesAhead(20)).toEqual([]);
    goings.send("a", { x: 2, z: 6, turn: 0, doing: "stand" });
    expect(goings.isToBeSent("a")).toBe(true);
    watch(goings, ["a"], 1);
    expect(goings.isToBeSent("a")).toBe(false);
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
    expect(asked).toEqual(expect.arrayContaining(["walk", "get-up", "tend", "sit"]));
    isReady = true;
    expect(watch(goings, ["a", "b"]).of("a").at(-1)).toMatchObject({ x: 0, z: 0 });
  });
});
