import { describe, expect, it } from "vitest";
import type { Fate } from "../../../../../src/application/view/viewModel";
import { lineUp } from "../../../../../src/presentation/afterBattle/lineUp";
import { isDown } from "../../../../../src/presentation/afterBattle/troupe/acts";
import { Troupe } from "../../../../../src/presentation/afterBattle/troupe/troupe";
import type { Room } from "../../../../../src/presentation/battle/room/room";
import { between, roundRoom } from "../../../../../src/presentation/battle/room/room";
import type { Laid } from "../../../../../src/presentation/camp/onFoot/layingDown";
import { NOTHING_LAID } from "../../../../../src/presentation/camp/onFoot/layingDown";
import type { Stance } from "../../../../../src/presentation/camp/onFoot/performer";
import type { Rooms } from "../../../../../src/presentation/camp/onFoot/rooms";
import { passageFor, roomThere } from "../../../../../src/presentation/camp/onFoot/rooms";
import type { Walker } from "../../../../../src/presentation/camp/onFoot/walking";
import { apart } from "../../../../../src/presentation/camp/onFoot/wayRound";
import { glideAlong } from "../../../../../src/presentation/figures/footwork";

const WIDE = 16 / 9;
const TALL = 390 / 844;
const LOOK = 0.1;
/** The room everybody takes here: on their feet, and lying on the ground. */
const UP = roundRoom(0.36, 1.75);
const LYING: Room = [{ band: 0, from: { x: 0, z: -0.8 }, to: { x: 0, z: 0.6 }, reach: 0.25 }];
const rooms: Rooms = (_id, poses) => (poses.some(isDown) ? LYING : UP);
/** Here whoever gets up sweeps the ground on both sides with a long gun. */
const SWEEP: Room = [{ band: 0, from: { x: -0.8, z: 0 }, to: { x: 0.8, z: 0 }, reach: 0.45 }];
const withLongGuns: Rooms = (id, poses) => (poses.some(({ clip }) => clip === "get-up") ? [...LYING, ...SWEEP] : rooms(id, poses));
/** People are looked at only every so often on their way: they may be so much further in between, in metres. */
const LEEWAY = 0.02;
const turnOf = (turn: number) => ((180 - turn) * Math.PI) / 180;

/** Walks as fast as anybody, on no feet. */
const walker: Walker = (_id, from, way, { gait: { rounds }, turn, past }) => [glideAlong({ x: from.x, z: from.z, heading: turnOf(from.turn) }, way, { rounds, heading: turnOf(turn), past })];

interface Field {
  readonly troupe: Troupe;
  readonly fallen: readonly string[];
  readonly spots: ReadonlyMap<string, { readonly x: number; readonly z: number; readonly turn: number }>;
}

/** So many of a band lined up, the first of them fallen. */
function field(people: number, fell: number, { aspect = WIDE, hasMoves = true, take = rooms, laid = NOTHING_LAID } = {}): Field {
  const who = Array.from({ length: people }, (_, index) => ({ id: `f${index}`, fell: index < fell, leads: index === 0 }));
  const { spots } = lineUp(who, aspect, passageFor(rooms, who.map(({ id }) => id)));
  const members = who.map(({ id, fell: down }) => ({ id, fell: down, fate: null, hasMoves, spot: spots.get(id)! }));
  return { troupe: new Troupe(members, { walker, rooms: take, laid }), spots, fallen: who.filter(({ fell: down }) => down).map(({ id }) => id) };
}

/** Here everybody holds something as long as an arm, which lies half a metre ahead of whoever is to take it up. */
const WEAPON: Room = [{ band: 0, from: { x: -0.4, z: 0.5 }, to: { x: 0.4, z: 0.5 }, reach: 0.05 }];
const ARMED: Laid = Object.assign(() => WEAPON, { onItsWay: (_id: string, stance: Stance) => (stance.putDown ? roomThere(WEAPON, stance.putDown) : []) });

const roomOf = (stance: Stance) => roomThere(rooms("anybody", [stance.pose]), stance);

/** How much is left free, at least, between anybody on their feet and anybody else, or a body lying there, between two moments. */
function freeRound({ troupe }: Field, from: number, to: number): number {
  let least = Infinity;
  for (let now = from; now < to; now += LOOK) {
    const all = [...troupe.at(now)].map(([, stance]) => ({ room: roomOf(stance), isUp: !isDown(stance.pose) && stance.pose.clip !== "get-up" }));
    for (const [index, one] of all.entries()) {
      if (!one.isUp) continue;
      least = Math.min(least, ...all.filter((other, at) => at > index || !other.isUp).map((other) => between(one.room, other.room)));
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

  it("has a comrade who is called to the next one get to their feet first, and take up what they laid down", () => {
    // The only one on their feet, who is still bowed over the dead, or getting up from beside the living.
    for (const [fate, later] of [["dead", 0.2], ["wounded", 0.8]] as const) {
      const { troupe } = field(3, 2);
      const there = troupe.attend("f0", 0);
      troupe.tell("f0", fate, there);
      const called = there + later;
      const next = called + troupe.attend("f1", called);
      const looks = Array.from({ length: Math.ceil((next - called) / LOOK) }, (_, look) => troupe.at(called + look * LOOK).get("f2")!);
      const shares = looks.map(({ putDown }) => putDown?.share ?? 0);
      const inHand = shares.indexOf(0);
      expect(inHand, fate).toBeGreaterThan(1);
      // It comes up from the ground bit by bit, and they are in the one place meanwhile.
      const comesUp = shares.slice(0, inHand + 1).map((share, look) => (shares[look - 1] ?? share) - share);
      expect(Math.max(...comesUp), fate).toBeLessThan(0.5);
      expect(looks.slice(0, inHand).every((stance) => apart(stance, looks[0]!) < 0.01), fate).toBe(true);
      expect(troupe.at(next).get("f2"), fate).toMatchObject({ pose: { clip: "tend" }, putDown: { share: 1 } });
    }
  });

  /** Who kneels beside a fallen fighter once they are there. */
  const kneeling = (troupe: Troupe, now: number) => [...troupe.at(now)].find(([, { pose }]) => pose.clip === "tend")!;
  /** People who stand or lie in these places, by their ids. */
  const inPlaces = (spots: Readonly<Record<string, readonly [x: number, z: number]>>, fallen: readonly string[], take = rooms) => new Troupe(Object.entries(spots).map(([id, [x, z]]) => ({ id, fell: fallen.includes(id), fate: null, hasMoves: true, spot: { x, z, turn: 0 } })), { walker, rooms: take, laid: NOTHING_LAID });

  it("rather sends another a little further off than one who is only getting up", () => {
    const troupe = inPlaces({ first: [0, 0], second: [2.4, 0], near: [0.5, 2], further: [5.2, 0.5] }, ["first", "second"]);
    const there = troupe.attend("first", 0);
    expect(kneeling(troupe, there)[0]).toBe("near");
    troupe.tell("first", "wounded", there);
    expect(kneeling(troupe, there + troupe.attend("second", there))[0]).toBe("further");
  });

  it("has them kneel no nearer than they can come and leave with all they hold in hand", () => {
    // On their feet they reach far out with it, and it is on the ground while they kneel.
    const armed = roundRoom(0.7, 1.75);
    const withLongArms: Rooms = (id, poses) => (poses.every(({ clip }) => clip === "idle") ? armed : rooms(id, poses));
    const troupe = inPlaces({ fallen: [0, 0], comrade: [0, 3], other: [9, 9] }, ["fallen"], withLongArms);
    const [, there] = kneeling(troupe, troupe.attend("fallen", 0));
    expect(between(roomThere(armed, there), LYING)).toBeGreaterThan(0);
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

describe("going back to their places", () => {
  it.each([[2, 1], [6, 4], [10, 3], [16, 5], [20, 8]])("takes everybody of %i who is on their feet, %i having fallen, back to where they stood, through nobody", (people, fell) => {
    for (const aspect of [WIDE, TALL]) {
      const scene = field(people, fell, { aspect });
      const { troupe, fallen, spots } = scene;
      let now = 0;
      for (const [index, id] of fallen.entries()) {
        now += troupe.attend(id, now);
        now += troupe.tell(id, FATES[index % FATES.length]!, now).wordless + 3;
      }
      troupe.goBack(now);
      expect(freeRound(scene, now, now + 15)).toBeGreaterThan(-LEEWAY);
      const able = [...spots.keys()].filter((id) => !fallen.includes(id) || ["scarred", "recovered"].includes(FATES[fallen.indexOf(id) % FATES.length]!));
      for (const id of able) expect(apart(troupe.at(now + 30).get(id)!, spots.get(id)!)).toBeLessThan(0.1);
    }
  });

  it("asks nothing of whoever is there already", () => {
    const { troupe } = field(5, 1);
    const before = troupe.at(0);
    troupe.goBack(0);
    expect(troupe.at(10)).toEqual(before);
  });
});

describe("rising a level", () => {
  it("happens one after another, each in their place with nobody passing them", () => {
    const { troupe, spots } = field(8, 0);
    const from = 2;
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
  const known = new Troupe(members, { walker, rooms, laid: NOTHING_LAID });
  const stances = known.at(0);
  for (const id of fates.keys()) expect(stances.get(id), id).toEqual(troupe.at(1).get(id));
  // Nobody has learnt yet what became of this one, who lies as they fell and can still be asked after.
  expect(isDown(stances.get("f4")!.pose)).toBe(true);
  expect(known.attend("f0", 0)).toBe(0);
  expect(known.attend("f4", 0)).toBeGreaterThan(0);
});

describe("what the fallen held", () => {
  const lies = ({ putDown }: Stance) => (putDown ? roomThere(WEAPON, putDown) : []);

  it("lies on the ground beside them, clear of everybody there", () => {
    const { troupe, fallen } = field(8, 5, { laid: ARMED });
    const all = [...troupe.at(0)];
    for (const [id, stance] of all) {
      expect(stance.putDown?.share, id).toBe(fallen.includes(id) ? 1 : undefined);
      if (!stance.putDown) continue;
      const others = all.flatMap(([other, about]) => [roomOf(about), ...(other === id ? [] : [lies(about)])]);
      expect(between(lies(stance), others.flat()), id).toBeGreaterThan(0);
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

  it("is walked round by those who come to help and go back", () => {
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
    troupe.goBack(now);
    watch(now + 15);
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
    slow.troupe.goBack(0);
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
