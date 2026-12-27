import { describe, expect, it } from "vitest";
import type { Fate } from "../../../../../src/application/view/viewModel";
import { glideAlong } from "../../../../../src/presentation/battle/babylon/footwork";
import { between, roundRoom } from "../../../../../src/presentation/battle/room/room";
import type { Room } from "../../../../../src/presentation/battle/room/room";
import type { Standing } from "../../../../../src/presentation/camp/road/ground";
import { lineUp } from "../../../../../src/presentation/afterBattle/lineUp";
import { isDown } from "../../../../../src/presentation/afterBattle/troupe/acts";
import type { Laid } from "../../../../../src/presentation/camp/onFoot/layingDown";
import { NOTHING_LAID } from "../../../../../src/presentation/camp/onFoot/layingDown";
import type { Stance } from "../../../../../src/presentation/camp/onFoot/performer";
import { passageFor, roomThere } from "../../../../../src/presentation/camp/onFoot/rooms";
import type { Rooms } from "../../../../../src/presentation/camp/onFoot/rooms";
import { Troupe } from "../../../../../src/presentation/afterBattle/troupe/troupe";
import type { Walker } from "../../../../../src/presentation/camp/onFoot/walking";
import { apart } from "../../../../../src/presentation/camp/onFoot/wayRound";

const WIDE = 16 / 9;
const TALL = 390 / 844;
const LOOK = 0.1;
/** The room everybody takes here: on their feet, and lying on the ground; and the chest. */
const UP = roundRoom(0.36, 1.75);
const LYING: Room = [{ band: 0, from: { x: 0, z: -0.8 }, to: { x: 0, z: 0.6 }, reach: 0.25 }];
const CHEST: Room = [0, 1, 2].map((band) => ({ band, from: { x: -0.2, z: 0 }, to: { x: 0.2, z: 0 }, reach: 0.42 }));
const rooms: Rooms = (_id, poses) => (poses.some(isDown) ? LYING : UP);
/** Here whoever gets up sweeps the ground on both sides with a long gun. */
const SWEEP: Room = [{ band: 0, from: { x: -0.8, z: 0 }, to: { x: 0.8, z: 0 }, reach: 0.45 }];
const withLongGuns: Rooms = (id, poses) => (poses.some(({ clip }) => clip === "get-up") ? [...LYING, ...SWEEP] : rooms(id, poses));
/** People are looked at only every so often on their way: they may be so much further in between, in metres. */
const LEEWAY = 0.02;
/** Whoever throws something in stands no further from the chest than this, in metres. */
const IN_REACH = 0.3;
const turnOf = (turn: number) => ((180 - turn) * Math.PI) / 180;

/** Walks as fast as anybody, on no feet. */
const walker: Walker = (_id, from, way, { gait: { rounds }, turn, past }) => [glideAlong({ x: from.x, z: from.z, heading: turnOf(from.turn) }, way, { rounds, heading: turnOf(turn), past })];

interface Field {
  readonly troupe: Troupe;
  readonly fallen: readonly string[];
  readonly spots: ReadonlyMap<string, { readonly x: number; readonly z: number; readonly turn: number }>;
  readonly chest: Standing;
}

/** So many of a band lined up, the first of them fallen. */
function field(people: number, fell: number, { aspect = WIDE, loot = true, hasMoves = true, take = rooms, laid = NOTHING_LAID } = {}): Field {
  const who = Array.from({ length: people }, (_, index) => ({ id: `f${index}`, fell: index < fell, leads: index === 0 }));
  const { spots, chest } = lineUp(who, aspect, passageFor(rooms, who.map(({ id }) => id)));
  const members = who.map(({ id, fell: down }) => ({ id, fell: down, fate: null, hasMoves, spot: spots.get(id)! }));
  return { troupe: new Troupe(members, loot ? { at: chest, room: () => roomThere(CHEST, chest) } : null, walker, take, laid), spots, chest, fallen: who.filter(({ fell: down }) => down).map(({ id }) => id) };
}

/** Here everybody holds something as long as an arm, which lies half a metre ahead of whoever is to take it up. */
const WEAPON: Room = [{ band: 0, from: { x: -0.4, z: 0.5 }, to: { x: 0.4, z: 0.5 }, reach: 0.05 }];
const ARMED: Laid = Object.assign(() => WEAPON, { onItsWay: (_id: string, stance: Stance) => (stance.putDown ? roomThere(WEAPON, stance.putDown) : []) });

const roomOf = (stance: Stance) => roomThere(rooms("anybody", [stance.pose]), stance);

/** How much is left free, at least, between anybody on their feet and anybody else, a body lying there, or the chest, between two moments. */
function freeRound({ troupe, chest }: Field, from: number, to: number): number {
  let least = Infinity;
  const inPlace = roomThere(CHEST, chest);
  for (let now = from; now < to; now += LOOK) {
    const all = [...troupe.at(now)].map(([, stance]) => ({ room: roomOf(stance), isUp: !isDown(stance.pose) && stance.pose.clip !== "get-up" }));
    for (const [index, one] of all.entries()) {
      if (!one.isUp) continue;
      least = Math.min(least, between(one.room, inPlace), ...all.filter((other, at) => at > index || !other.isUp).map((other) => between(one.room, other.room)));
    }
  }
  return least;
}
const FATES: readonly Fate[] = ["dead", "scarred", "wounded", "recovered"];

describe("finding out about a fallen fighter", () => {
  it("takes the nearest one on their feet to them, who lays down what they hold and kneels beside them", () => {
    const { troupe, spots } = field(6, 3);
    const there = troupe.attend("f0", 0);
    expect(there).toBeGreaterThan(1);
    const now = troupe.at(there);
    const [comrade, ...more] = [...now].filter(([, { pose }]) => pose.clip === "tend");
    expect(more).toEqual([]);
    expect(apart(comrade![1], spots.get("f0")!)).toBeLessThan(1);
    expect(comrade![1].putDown?.share).toBe(1);
    expect(now.get("f0")?.pose.clip).toBe("cling");
    // The others stay as they are, on the ground or on their feet.
    for (const [id, stance] of now) if (id !== "f0" && id !== comrade![0]) expect(stance).toEqual(troupe.at(0).get(id));
  });

  it("has them kneel clear of a long gun that the fallen one gets up with, no further off than it takes", () => {
    const { troupe, spots } = field(6, 1, { take: withLongGuns });
    const there = troupe.attend("f0", 0);
    const comrade = [...troupe.at(there).values()].find(({ pose }) => pose.clip === "tend")!;
    const spot = spots.get("f0")!;
    expect(between(roomThere(UP, comrade), roomThere(SWEEP, spot))).toBeGreaterThan(0);
    expect(apart(comrade, spot)).toBeLessThan(1.7);
  });

  it("has the dead go limp and stay so, with their comrade bowed over them", () => {
    const { troupe } = field(6, 3);
    const there = troupe.attend("f0", 0);
    const told = there + troupe.tell("f0", "dead", there).wordless;
    const stance = (now: number) => troupe.at(now).get("f0")!.pose;
    expect(stance(told)).toMatchObject({ clip: "go-limp", at: 1 });
    expect(stance(told + 60)).toEqual(stance(told));
    expect([...troupe.at(told).values()].some(({ pose }) => pose.clip === "tend")).toBe(true);
  });

  it("has the living get up as far as their fate lets them, and their comrade go back", () => {
    for (const [fate, isUp] of [["recovered", true], ["scarred", true], ["wounded", false]] as const) {
      const scene = field(6, 3);
      const there = scene.troupe.attend("f1", 0);
      scene.troupe.tell("f1", fate, there);
      const after = scene.troupe.at(there + 20);
      expect(after.get("f1")!.pose.clip === "get-up", fate).toBe(!isUp);
      expect(isDown(after.get("f1")!.pose), fate).toBe(false);
      for (const id of ["f3", "f4", "f5"]) expect(apart(after.get(id)!, scene.spots.get(id)!), fate).toBeLessThan(0.1);
    }
  });

  it("goes on without anybody where nobody can walk, and asks nothing of whoever isn't lying there with their fate unknown", () => {
    const alone = field(2, 2);
    expect(alone.troupe.attend("f0", 0)).toBe(0);
    expect(alone.troupe.tell("f0", "wounded", 0).wordless).toBeGreaterThan(0);
    expect(alone.troupe.tell("f0", "dead", 1).lasts).toBe(0);
    expect(alone.troupe.attend("f0", 1)).toBe(0);
    const { troupe } = field(3, 1);
    expect([troupe.attend("f2", 0), troupe.attend("nobody", 0), troupe.tell("f2", "dead", 0).lasts]).toEqual([0, 0, 0]);
  });

  it("does with a body that has none of the camp's moves: it lies, and gets up as it fell", () => {
    const { troupe } = field(3, 2, { hasMoves: false });
    const lying = troupe.at(0).get("f0");
    troupe.attend("f0", 0);
    expect(troupe.at(1).get("f0")).toEqual(lying);
    troupe.tell("f0", "dead", 1);
    expect(troupe.at(20).get("f0")).toEqual(lying);
    troupe.tell("f1", "recovered", 1);
    expect(isDown(troupe.at(20).get("f1")!.pose)).toBe(false);
  });
});

describe("emptying everybody's pockets", () => {
  it.each([[1, 0], [2, 1], [5, 0], [6, 4], [10, 3], [16, 5], [20, 0], [20, 8]])("takes everybody of %i who can walk, %i having fallen, to the chest and back through nobody", (people, fell) => {
    for (const aspect of [WIDE, TALL]) {
      const scene = field(people, fell, { aspect });
      const { troupe, fallen, spots } = scene;
      let now = 0;
      for (const [index, id] of fallen.entries()) {
        now += troupe.attend(id, now);
        now += troupe.tell(id, FATES[index % FATES.length]!, now).wordless + 3;
      }
      const throws = troupe.emptyPockets(now);
      const able = [...spots.keys()].filter((id) => !fallen.includes(id) || ["scarred", "recovered"].includes(FATES[fallen.indexOf(id) % FATES.length]!));
      expect(throws.map(({ by }) => by).toSorted()).toEqual([...able, ...able].toSorted());
      for (const { by, at } of throws) expect(between(roomOf(troupe.at(at).get(by)!), roomThere(CHEST, scene.chest))).toBeLessThan(IN_REACH);
      const last = throws.at(-1)?.at ?? now;
      expect(freeRound(scene, now, last + 10)).toBeGreaterThan(-LEEWAY);
      // Then everybody is back where they stood, looking the way they did.
      for (const id of able) expect(apart(troupe.at(last + 30).get(id)!, spots.get(id)!)).toBeLessThan(0.1);
    }
  });

  it("has several at it at once, so that a band of six is done in 13 seconds and one of twenty in 50", () => {
    for (const [people, seconds] of [[6, 13], [20, 50]] as const) {
      const last = field(people, 0).troupe.emptyPockets(0).at(-1)?.at ?? Infinity;
      expect(last, `${people} people`).toBeLessThan(seconds);
    }
  });

  it("does nothing where there is no chest, and whoever is beside a fallen one goes home", () => {
    const { troupe, spots } = field(4, 1, { loot: false });
    troupe.attend("f0", 0);
    troupe.tell("f0", "dead", 5);
    expect(troupe.emptyPockets(10)).toEqual([]);
    const home = troupe.goHome(10);
    expect(home).toBeGreaterThan(10);
    for (const [id, spot] of spots) expect(apart(troupe.at(home).get(id)!, spot)).toBeLessThan(0.1);
  });
});

describe("rising a level", () => {
  it("happens one after another, each in their place with nobody passing them", () => {
    const { troupe, spots } = field(8, 0);
    const throws = troupe.emptyPockets(0);
    const from = throws.at(-1)!.at;
    const rises = troupe.exult(["f1", "f4", "f6"], from, 9);
    const times = [...rises.values()].toSorted((a, b) => a - b);
    expect(times[0]).toBeGreaterThanOrEqual(from);
    for (const [index, at] of times.slice(1).entries()) expect(at - times[index]!).toBeGreaterThanOrEqual(1.4);
    for (const [id, at] of rises) {
      const all = troupe.at(at + 0.9);
      expect(apart(all.get(id)!, spots.get(id)!)).toBeLessThan(0.1);
      expect(all.get(id)!.pose.over?.[0]?.clip).toBe("exult");
      for (let now = at; now < at + 5; now += LOOK) {
        for (const [other, stance] of troupe.at(now)) if (other !== id && stance.pose.over?.[0]?.clip === "walk") expect(Math.abs(stance.x - spots.get(id)!.x)).toBeGreaterThan(0.6);
      }
    }
  });

  it("takes no longer for many than it is given", () => {
    const { troupe, spots } = field(20, 0);
    const rises = [...troupe.exult([...spots.keys()], 0, 9).values()];
    expect(Math.max(...rises)).toBeLessThanOrEqual(9);
  });
});

it("begins with everybody as their fate has left them, where it is known already", () => {
  const { troupe, spots } = field(8, 4);
  const fates = new Map(FATES.map((fate, index): [string, Fate] => [`f${index}`, fate]));
  troupe.settle(fates, 0);
  const members = [...spots].map(([id, spot], index) => ({ id, spot, fell: index < 5, fate: fates.get(id) ?? null, hasMoves: true }));
  const known = new Troupe(members, null, walker, rooms);
  const stances = known.at(0);
  for (const id of fates.keys()) expect(stances.get(id), id).toEqual(troupe.at(1).get(id));
  // Nobody has learnt yet what became of this one, who lies as they fell and can still be asked after.
  expect(isDown(stances.get("f4")!.pose)).toBe(true);
  expect(known.attend("f0", 0)).toBe(0);
  expect(known.attend("f4", 0)).toBeGreaterThan(0);
});

describe("what the fallen held", () => {
  const lies = ({ putDown }: Stance) => (putDown ? roomThere(WEAPON, putDown) : []);

  it("lies on the ground beside them, clear of everybody there and of the chest", () => {
    const { troupe, fallen, chest } = field(8, 5, { laid: ARMED });
    const all = [...troupe.at(0)];
    for (const [id, stance] of all) {
      expect(stance.putDown?.share, id).toBe(fallen.includes(id) ? 1 : undefined);
      if (!stance.putDown) continue;
      const others = all.flatMap(([other, about]) => [roomOf(about), ...(other === id ? [] : [lies(about)])]);
      expect(between(lies(stance), [...roomThere(CHEST, chest), ...others.flat()]), id).toBeGreaterThan(0);
    }
  });

  it.each(["recovered", "scarred"] as const)("is taken up again by one who gets up (%s), before all of it has been seen, and brought to their place", (fate) => {
    const { troupe } = field(6, 3, { laid: ARMED });
    const { lasts } = troupe.tell("f1", fate, 0);
    const during = Array.from({ length: Math.ceil(lasts / LOOK) }, (_, look) => troupe.at(look * LOOK).get("f1")!);
    expect(during.filter(({ pose }) => pose.clip === "get-up").every(({ putDown }) => putDown?.share === 1)).toBe(true);
    expect(during.some(({ pose }) => pose.over?.some(({ clip }) => clip === "take-up"))).toBe(true);
    expect(troupe.at(lasts - 0.01).get("f1")!.putDown?.share).toBeLessThan(0.01);
    const [after, last] = [troupe.at(lasts + 0.1), troupe.at(lasts + 20)].map((stances) => stances.get("f1")!) as [Stance, Stance];
    expect([after.putDown, last.putDown]).toEqual([undefined, undefined]);
    expect(Math.abs(last.turn)).toBeLessThan(1);
  });

  it.each(["dead", "wounded"] as const)("stays where it is when they don't get up: %s", (fate) => {
    const { troupe } = field(6, 3, { laid: ARMED });
    const before = troupe.at(0).get("f1")!.putDown;
    const { lasts } = troupe.tell("f1", fate, 0);
    for (const now of [0.5, lasts, lasts + 20]) expect(troupe.at(now).get("f1")!.putDown).toEqual(before);
  });

  it("is walked round by those who come to help and those who bring the loot", () => {
    const scene = field(8, 4, { laid: ARMED });
    const { troupe, fallen } = scene;
    let now = 0;
    let least = Infinity;
    const watch = (until: number) => {
      for (; now < until; now += LOOK) {
        const all = [...troupe.at(now)];
        for (const [id, stance] of all) {
          if (isDown(stance.pose) || stance.pose.clip === "get-up") continue;
          for (const [other, about] of all) if (other !== id && about.putDown?.share === 1) least = Math.min(least, between(roomOf(stance), lies(about)));
        }
      }
    };
    for (const [index, id] of fallen.entries()) {
      watch(now + troupe.attend(id, now));
      watch(now + troupe.tell(id, FATES[index]!, now).lasts + 3);
    }
    watch(Math.max(...troupe.emptyPockets(now).map(({ at }) => at)) + 8);
    expect(least).toBeGreaterThan(-LEEWAY);
  });

  it("stays in the hands of those whose bodies have none of the camp's moves", () => {
    const { troupe } = field(3, 2, { hasMoves: false, laid: ARMED });
    expect(troupe.at(0).get("f0")!.putDown).toBeUndefined();
  });
});

describe("having all of it over at once", () => {
  it("leaves everybody as they will be in the end, whatever they were at", () => {
    const slow = field(8, 4);
    const fates = new Map(slow.fallen.map((id, index): [string, Fate] => [id, FATES[index]!]));
    for (const [id, fate] of fates) slow.troupe.tell(id, fate, 0);
    slow.troupe.goHome(0);
    const quick = field(8, 4);
    quick.troupe.attend("f0", 0);
    quick.troupe.settle(fates, 1.3);
    const [patient, hurried] = [slow.troupe.at(30), quick.troupe.at(1.4)];
    for (const [id, stance] of hurried) {
      expect(apart(stance, patient.get(id)!), id).toBeLessThan(0.1);
      expect(stance.pose, id).toEqual(patient.get(id)!.pose);
      expect(stance.putDown, id).toBeUndefined();
    }
  });
});
