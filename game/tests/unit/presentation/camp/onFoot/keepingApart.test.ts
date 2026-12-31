import { describe, expect, it } from "vitest";
import type { Room } from "../../../../../src/presentation/battle/room/room";
import { between, roomAt, roundRoom } from "../../../../../src/presentation/battle/room/room";
import { bestOf, clearSteps, HARDLY, stepsTried, touchesOn } from "../../../../../src/presentation/camp/onFoot/clearSteps";
import { firstFree, placesRound, standsBy } from "../../../../../src/presentation/camp/onFoot/placesRound";
import { FREE, inTheWayOf, passageFor, roomDuring, roomThere, sideBySide, STROLL } from "../../../../../src/presentation/camp/onFoot/rooms";
import type { Walker } from "../../../../../src/presentation/camp/onFoot/walking";
import { distanceTo } from "../../../../../src/presentation/camp/onFoot/wayRound";
import type { Standing } from "../../../../../src/presentation/camp/road/ground";
import { besideOf, turnToward } from "../../../../../src/presentation/camp/road/ground";
import { POSES } from "../../../../../src/presentation/camp/road/poses";
import { glideAlong } from "../../../../../src/presentation/figures/footwork";

const SLIM = roundRoom(0.3, 1.8);
const STOUT = roundRoom(0.55, 1.8);
const MIDDLE = { x: 0, z: 0, turn: 0 };
const CHEST: Room = [0, 1].map((band) => ({ band, from: { x: -0.4, z: 0 }, to: { x: 0.4, z: 0 }, reach: 0.4 }));
const BEHIND = [180, 140, 220, 100, 260] as const;
const turnOf = (turn: number) => ((180 - turn) * Math.PI) / 180;
const walker: Walker = (_id, from, way, { gait: { rounds }, turn, past }) => [glideAlong({ x: from.x, z: from.z, heading: turnOf(from.turn) }, way, { rounds, heading: turnOf(turn), past })];

describe("giving out places round a thing", () => {
  const gathered = { room: CHEST, middle: MIDDLE, ways: BEHIND, about: [] };
  const comer = (id: string, x: number, room = SLIM) => ({ id, from: { x, z: 4 }, room });

  it("puts everybody as near as their own size lets them, looking at it, and in nobody else's place", () => {
    const [places = [], ...later] = placesRound(gathered, [comer("slim", 0), comer("stout", -3, STOUT), comer("other", 3)]);
    expect(later).toEqual([]);
    expect(places).toHaveLength(3);
    const placeOf = (id: string) => places.find((each) => each.id === id)!;
    for (const { room, place } of places) {
      expect(between(room, CHEST)).toBeGreaterThan(0);
      expect(Math.abs(Math.sin(((place.turn - turnToward(place, MIDDLE)) * Math.PI) / 180))).toBeLessThan(0.5);
    }
    for (const [one, other] of [["slim", "stout"], ["slim", "other"], ["stout", "other"]] as const) expect(between(placeOf(one).room, placeOf(other).room)).toBeGreaterThan(0);
    // Each comes to their own side of it, so that none crosses another's way.
    expect(placeOf("stout").place.x).toBeLessThan(placeOf("slim").place.x);
    expect(placeOf("slim").place.x).toBeLessThan(placeOf("other").place.x);
    const [[alone] = []] = placesRound(gathered, [comer("alone", 0)]);
    expect(between(alone!.room, CHEST)).toBeLessThan(0.15);
  });

  it("has whoever finds no room there with the others come after them, and nobody where somebody is all the while, if there is another place", () => {
    const comers = Array.from({ length: 8 }, (_, index) => comer(`f${index}`, index - 4));
    const lying = { room: roomThere(SLIM, { x: 0, z: 1, turn: 0 }) };
    const waves = placesRound({ ...gathered, about: [lying, { of: "f0", room: roomThere(SLIM, { x: -1, z: 0.8, turn: 0 }) }] }, comers);
    expect(waves.length).toBeGreaterThan(1);
    expect(waves.flat().map(({ id }) => id).toSorted()).toEqual(comers.map(({ id }) => id));
    for (const wave of waves) {
      for (const [index, { room }] of wave.entries()) {
        expect(between(room, lying.room)).toBeGreaterThan(0);
        for (const other of wave.slice(index + 1)) expect(between(room, other.room)).toBeGreaterThan(0);
      }
    }
  });

  it("takes the first of several places that is free, or else the one that is the least in anything", () => {
    const at = (x: number): Standing => ({ x, z: 0, turn: 0 });
    const taken = [roomThere(SLIM, at(0))];
    expect(firstFree([at(0.2), at(0.8), at(2)], SLIM, taken)?.place).toEqual(at(0.8));
    expect(firstFree([at(0.2), at(0.4), at(0.1)], SLIM, taken)?.place).toEqual(at(0.4));
    expect(firstFree([], SLIM, taken)).toBeNull();
  });

  it("has whoever gets up stand right there, or the least step away that clears what is in the way, ahead rather than aside", () => {
    const seat: Standing = { x: 1, z: 1, turn: 90 };
    expect(standsBy(seat, SLIM, []).place).toEqual(seat);
    const bench = [roomThere(CHEST, { x: 1, z: 1, turn: 90 })];
    const { place } = standsBy(seat, SLIM, bench);
    expect(between(roomThere(SLIM, place), bench[0]!)).toBeGreaterThan(0);
    expect(Math.hypot(place.x - seat.x, place.z - seat.z)).toBeLessThan(0.9);
    expect(place.turn).toBe(seat.turn);
    // Its back to the bench, whichever way that stands.
    const ahead = besideOf(seat, { x: 0, out: 1, turn: 0 });
    expect((place.x - seat.x) * (ahead.x - seat.x) + (place.z - seat.z) * (ahead.z - seat.z)).toBeGreaterThan(0.5);
  });
});

describe("walking clear of everybody", () => {
  const goer = (room: Room) => ({ id: "anybody", room, gait: { ...STROLL, rounds: 1 } });
  const from = { x: 0, z: 4, turn: 0 };
  const to = { x: 0, z: -4, turn: 0 };
  const post = (x: number, z: number) => roundRoom(0.3, 1.8).map((slice) => ({ ...slice, from: { x, z }, to: { x, z } }));
  const freeOn = (room: Room, taken: readonly Room[]) => Math.min(...clearSteps(walker, goer(room), from, to, taken).flatMap((at) => taken.map((each) => between(roomAt(room, at), each))));

  it("leads round what is in the way, further round the larger one is", () => {
    const taken = [post(0.1, 0), post(-1.6, 1)];
    for (const room of [SLIM, STOUT]) expect(freeOn(room, taken)).toBeGreaterThan(-0.01);
    const furthest = (room: Room) => Math.max(...clearSteps(walker, goer(room), from, to, taken).map(({ x }) => Math.abs(x)));
    expect(furthest(STOUT)).toBeGreaterThan(furthest(SLIM) + 0.05);
  });

  it("goes past what is lower than they are, and what is higher", () => {
    const arm: Room = [{ band: 6, from: { x: -2, z: 0 }, to: { x: 2, z: 0 }, reach: 0.1 }];
    expect(inTheWayOf(roundRoom(0.3, 1.2), arm)).toEqual([]);
    expect(inTheWayOf(SLIM, arm)).toHaveLength(1);
  });

  it("comes out of what somebody stands too near to bit by bit from the first step, not along it", () => {
    const beside = roundRoom(0.3, 1.8).map((slice) => ({ ...slice, from: { x: 0.5, z: 4.4 }, to: { x: 0.5, z: 3 } }));
    const goes = (x: number, z: number) => touchesOn(glideAlong({ x: from.x, z: from.z, heading: 0 }, [{ x, z }], { rounds: 1 }), SLIM, [beside]);
    expect(goes(-3, 3)).toBeLessThan(HARDLY);
    expect(goes(0, 3.55)).toBeGreaterThan(HARDLY);
  });

  it("is excused what somebody stood in only as they come out of it, not where they turn back into it", () => {
    const before = roundRoom(0.3, 1.8).map((slice) => ({ ...slice, from: { x: -3, z: -0.5 }, to: { x: 3, z: -0.5 } }));
    const goes = (...way: readonly [x: number, z: number][]) => touchesOn(glideAlong({ x: 0, z: 0, heading: 0 }, way.map(([x, z]) => ({ x, z })), { rounds: 1 }), SLIM, [before]);
    expect(goes([0, 0.45], [3, 3])).toBeLessThan(HARDLY);
    expect(goes([0, 0.45], [0.2, 0.05], [3, 3])).toBeGreaterThan(HARDLY);
  });

  it("sees what swings into somebody in a turn that is over in a moment", () => {
    const laden: Room = [{ band: 1, from: { x: 0, z: 0 }, to: { x: 0, z: 1 }, reach: 0.2 }];
    const turning = (radians: number) => Array.from({ length: 7 }, (_, index) => ({ x: 0, z: 0, heading: (radians * index) / 6, round: 0, share: 1 }));
    const inTheTurn = roomAt(laden, { x: 0, z: 0, heading: 1 }).map((slice) => ({ ...slice, from: slice.to, reach: 0.1 }));
    expect(touchesOn(turning(2), laden, [inTheTurn])).toBeGreaterThan(HARDLY);
    expect(touchesOn(turning(-2), laden, [inTheTurn])).toBe(0);
  });

  it("goes round a fence, however much room there is over it", () => {
    const fence = { from: { x: -1, z: 0 }, to: { x: 1, z: 0 }, clear: 0.6 };
    const steps = clearSteps(walker, goer(SLIM), from, to, [], { fences: [fence] });
    expect(steps.at(-1)).toMatchObject({ x: expect.closeTo(to.x, 1), z: expect.closeTo(to.z, 1) });
    expect(Math.min(...steps.map((at) => distanceTo(fence, at)))).toBeGreaterThan(0.5);
  });

  it("counts how far feet stray past a fence, but not a little, nor for whoever stands too near to it already as they come away", () => {
    const fence = { from: { x: -5, z: 0 }, to: { x: 5, z: 0 }, clear: 0.6 };
    const goes = (...way: readonly [x: number, z: number][]) => touchesOn(glideAlong({ x: 0, z: way[0]![1], heading: 0 }, way.map(([x, z]) => ({ x, z })), { rounds: 1 }), SLIM, [], 0, [fence]);
    expect(goes([0, 0.55], [3, 0.55])).toBe(0);
    expect(goes([0, 0.3], [0, 3])).toBe(0);
    expect(goes([0, 1], [1, 0.3], [2, 1])).toBeGreaterThan(HARDLY);
  });

  it("goes on to the next way at once where the steps along one come out as those along the way before", () => {
    const post = roundRoom(0.3, 1.8).map((slice) => ({ ...slice, from: { x: 0.1, z: 0 }, to: { x: 0.1, z: 0 } }));
    const straight = glideAlong({ x: 0, z: 4, heading: Math.PI }, [to], { rounds: 1 });
    const steps: Walker = () => Array.from({ length: 5 }, () => straight);
    const touches = [...stepsTried(steps, goer(SLIM), from, to, [post])].map((tried) => tried!.touches);
    expect(Math.min(...touches)).toBeGreaterThan(HARDLY);
    expect(touches.length).toBeLessThan(10);
  });

  it("tries a way as far off everything as the best so far first, and the others after it", () => {
    const wall = Array.from({ length: 9 }, (_, index) => post((index - 4) * 0.5, 0));
    const tried = (keeps?: number) => [...new Set([...stepsTried(walker, goer(SLIM), from, to, wall, { keeps })].flatMap((each) => (each ? [each.keeps] : [])))];
    const usual = tried();
    expect(usual.length).toBeGreaterThan(2);
    const best = usual[2]!;
    expect(tried(best)).toEqual([best, ...usual.filter((keeps) => keeps !== best)]);
  });

  it("brushes against something sooner than go a long way round it, but walks through nothing to be there earlier", () => {
    const tried = (steps: number, touches: number) => ({ footings: clearSteps(walker, goer(SLIM), from, to, []).slice(0, 1).flatMap((footing) => Array.from({ length: steps }, () => footing)), touches, since: 0, keeps: 0 });
    const taken = (...tries: readonly ReturnType<typeof tried>[]) => {
      const search = bestOf(tries);
      let step = search.next();
      while (!step.done) step = search.next();
      return step.value;
    };
    const [short, farRound] = [tried(100, 0.03), tried(3000, 0.02)];
    expect(taken(farRound, short)).toBe(short);
    const [through, round] = [tried(100, 2), tried(3000, 0.02)];
    expect(taken(through, round)).toBe(round);
  });

  it("goes even where there is no way through, by the way that is the least in anything", () => {
    const wall = Array.from({ length: 9 }, (_, index) => post((index - 4) * 0.5, -4));
    expect(clearSteps(walker, goer(SLIM), from, to, wall).at(-1)).toMatchObject({ x: expect.closeTo(0, 1), z: expect.closeTo(-4, 1) });
  });

  it("asks for so much between two that the widest of them come through", () => {
    const passage = passageFor((id) => (id === "stout" ? STOUT : SLIM), ["slim", "stout"]);
    const taken = [post(-passage / 2, 0), post(passage / 2, 0)];
    expect(freeOn(STOUT, taken)).toBeGreaterThan(0);
  });

  it("stands two side by side no further apart than they need, whichever side they hold something on", () => {
    // A pan held out to one side, lower than the other's elbows.
    const cook: Room = [...SLIM, { band: 3, from: { x: 0.3, z: 0 }, to: { x: 0.8, z: 0 }, reach: 0.1 }];
    const rooms = (id: string) => (id === "cook" ? cook : SLIM);
    const apart = ([["cook", "slim"], ["slim", "cook"], ["cook", "cook"], ["slim", "slim"]] as const).map(([left, right]) => {
      const metres = sideBySide(rooms, left, right);
      expect(between(roomThere(rooms(left), { x: 0, z: 0, turn: 0 }), roomThere(rooms(right), { x: metres, z: 0, turn: 0 }))).toBeCloseTo(FREE, 2);
      return metres;
    });
    expect(apart[0]).not.toBeCloseTo(apart[1]!, 1);
    expect(apart[3]).toBeLessThan(Math.max(apart[0]!, apart[1]!));
  });
});

it("reckons with wherever an act takes somebody, from its beginning to its end", () => {
  const goes = { lasts: 1, at: (seconds: number) => ({ x: seconds * 3, z: 0, turn: 0, pose: POSES.stand }) };
  const room = roomDuring(goes, () => SLIM);
  for (const x of [0, 1.5, 3]) expect(between(room, [{ band: 0, from: { x, z: 0 }, to: { x, z: 0 }, reach: 0 }])).toBeLessThan(0);
  expect(between(room, [{ band: 0, from: { x: 4, z: 0 }, to: { x: 4, z: 0 }, reach: 0 }])).toBeGreaterThan(0);
});
