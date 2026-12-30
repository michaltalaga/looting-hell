import { describe, expect, it } from "vitest";
import type { Fate } from "../../../../../src/application/view/viewModel";
import { lineUp } from "../../../../../src/presentation/afterBattle/lineUp";
import { AT_DESK, isDown } from "../../../../../src/presentation/afterBattle/troupe/acts";
import type { Load } from "../../../../../src/presentation/afterBattle/troupe/loads";
import { Troupe } from "../../../../../src/presentation/afterBattle/troupe/troupe";
import { fractionOf } from "../../../../../src/presentation/battle/fraction";
import type { Room } from "../../../../../src/presentation/battle/room/room";
import { between, roundRoom } from "../../../../../src/presentation/battle/room/room";
import type { Laid } from "../../../../../src/presentation/camp/onFoot/layingDown";
import { NOTHING_LAID } from "../../../../../src/presentation/camp/onFoot/layingDown";
import type { Stance } from "../../../../../src/presentation/camp/onFoot/performer";
import type { Rooms } from "../../../../../src/presentation/camp/onFoot/rooms";
import { passageFor, roomThere } from "../../../../../src/presentation/camp/onFoot/rooms";
import type { Walker } from "../../../../../src/presentation/camp/onFoot/walking";
import { apart } from "../../../../../src/presentation/camp/onFoot/wayRound";
import type { Standing } from "../../../../../src/presentation/camp/road/ground";
import { glideAlong } from "../../../../../src/presentation/figures/footwork";

const WIDE = 16 / 9;
const TALL = 390 / 844;
const LOOK = 0.1;
/** The room everybody takes here: on their feet, and lying on the ground; and the chest and the pile. */
const UP = roundRoom(0.36, 1.75);
const LYING: Room = [{ band: 0, from: { x: 0, z: -0.8 }, to: { x: 0, z: 0.6 }, reach: 0.25 }];
const CHEST: Room = [0, 1, 2].map((band) => ({ band, from: { x: -0.2, z: 0 }, to: { x: 0.2, z: 0 }, reach: 0.42 }));
const PILE = roundRoom(0.45, 0.4);
const DESK: Room = [0, 1].map((band) => ({ band, from: { x: -0.4, z: 0.37 }, to: { x: 0.4, z: 0.37 }, reach: 0.3 }));
const rooms: Rooms = (_id, poses) => (poses.some(isDown) ? LYING : UP);
/** Here whoever gets up sweeps the ground on both sides with a long gun. */
const SWEEP: Room = [{ band: 0, from: { x: -0.8, z: 0 }, to: { x: 0.8, z: 0 }, reach: 0.45 }];
const withLongGuns: Rooms = (id, poses) => (poses.some(({ clip }) => clip === "get-up") ? [...LYING, ...SWEEP] : rooms(id, poses));
/** People are looked at only every so often on their way: they may be so much further in between, in metres. */
const LEEWAY = 0.02;
/** Whoever throws something down stands no further from the pile than this, and whoever deals with somebody no further from them, in metres. */
const IN_REACH = 0.35;
/** The moves of whoever throws something down. */
const THROWS: readonly string[] = ["unpack", "carry-throw"];
const turnOf = (turn: number) => ((180 - turn) * Math.PI) / 180;

/** Walks as fast as anybody, on no feet. */
const walker: Walker = (_id, from, way, { gait: { rounds }, turn, past }) => [glideAlong({ x: from.x, z: from.z, heading: turnOf(from.turn) }, way, { rounds, heading: turnOf(turn), past })];

interface Field {
  readonly troupe: Troupe;
  readonly fallen: readonly string[];
  readonly spots: ReadonlyMap<string, { readonly x: number; readonly z: number; readonly turn: number }>;
  readonly chest: Standing;
  readonly pile: Standing;
  readonly client: Standing;
  readonly customs: Standing;
  readonly loads: ReadonlyMap<string, Load>;
}

/** What these have on them: every other one something in both arms, the rest one to three things in their pack. */
function loadsOf(ids: readonly string[]): ReadonlyMap<string, Load> {
  let find = 0;
  return new Map(ids.map((id, index): [string, Load] => [id, index % 2 === 1 ? { inArms: find++, inPack: [] } : { inArms: null, inPack: Array.from({ length: 1 + (index % 3) }, () => find++) }]));
}

/** So many of a band lined up, the first of them fallen, and whoever had the mission done waiting there, and Hell's customs where they are `declared` to. Those on their feet have something on them each, but for the one who `brings` what the client is to have. */
function field(people: number, fell: number, { aspect = WIDE, loot = true, isAwaited = true, declared = false, brings = null as string | null, hasMoves = true, take = rooms, laid = NOTHING_LAID } = {}): Field {
  const who = Array.from({ length: people }, (_, index) => ({ id: `f${index}`, fell: index < fell, leads: index === 0 }));
  const { spots, chest, pile, client, customs } = lineUp(who, aspect, passageFor(rooms, who.map(({ id }) => id)));
  const loads = loadsOf(loot ? who.filter(({ id, fell: down }) => !down && id !== brings).map(({ id }) => id) : []);
  const members = [
    ...who.map(({ id, fell: down, leads }) => ({ id, fell: down, leads, fate: null, hasMoves, spot: spots.get(id)!, isLaden: id === brings || (loads.get(id)?.inArms ?? null) !== null })),
    ...(isAwaited ? [{ id: "client", fell: false, fate: null, hasMoves, spot: client, awaits: "client" as const }] : []),
    ...(declared ? [{ id: "customs", fell: false, fate: null, hasMoves, spot: customs, awaits: "customs" as const, pose: AT_DESK }] : []),
  ];
  const desk = declared ? { at: customs, room: () => roomThere(DESK, customs) } : null;
  const before = loot ? { chest: { at: chest, room: () => roomThere(CHEST, chest) }, pile: { at: pile, room: () => roomThere(PILE, pile) }, desk } : { chest: null, pile: null, desk };
  return { troupe: new Troupe(members, before, loads, { walker, rooms: take, laid }), spots, chest, pile, client, customs, loads, fallen: who.filter(({ fell: down }) => down).map(({ id }) => id) };
}

/** Here everybody holds something as long as an arm, which lies half a metre ahead of whoever is to take it up. */
const WEAPON: Room = [{ band: 0, from: { x: -0.4, z: 0.5 }, to: { x: 0.4, z: 0.5 }, reach: 0.05 }];
const ARMED: Laid = Object.assign(() => WEAPON, { onItsWay: (_id: string, stance: Stance) => (stance.putDown ? roomThere(WEAPON, stance.putDown) : []) });

const roomOf = (stance: Stance) => roomThere(rooms("anybody", [stance.pose]), stance);

/** How much is left free, at least, between anybody on their feet and anybody else, a body lying there, the chest or the pile, between two moments. */
function freeRound({ troupe, chest, pile }: Field, from: number, to: number): number {
  let least = Infinity;
  const inPlace = [...roomThere(CHEST, chest), ...roomThere(PILE, pile)];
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

describe("throwing what was carried out onto a pile", () => {
  it.each([[1, 0], [2, 1], [5, 0], [6, 4], [10, 3], [16, 5], [20, 0], [20, 8]])("takes everybody of %i who has something, %i having fallen, to the pile and back through nobody", (people, fell) => {
    for (const aspect of [WIDE, TALL]) {
      const scene = field(people, fell, { aspect });
      const { troupe, fallen, spots, pile, loads } = scene;
      let now = 0;
      for (const [index, id] of fallen.entries()) {
        now += troupe.attend(id, now);
        now += troupe.tell(id, FATES[index % FATES.length]!, now).wordless + 3;
      }
      const thrown = troupe.bring(now);
      const all = [...loads].flatMap(([by, { inArms, inPack }]) => [...(inArms === null ? [] : [{ by, find: inArms, fromArms: true }]), ...inPack.map((find) => ({ by, find, fromArms: false }))]);
      expect(thrown.map(({ by, find, fromArms }) => ({ by, find, fromArms })).toSorted((a, b) => a.find - b.find)).toEqual(all);
      expect(thrown.map(({ at }) => at)).toEqual(thrown.map(({ at }) => at).toSorted((a, b) => a - b));
      for (const { by, at } of thrown) expect(between(roomOf(troupe.at(at).get(by)!), roomThere(PILE, pile))).toBeLessThan(IN_REACH);
      const last = thrown.at(-1)?.at ?? now;
      expect(freeRound(scene, now, last + 10)).toBeGreaterThan(-LEEWAY);
      // Then everybody is back where they stood, looking the way they did.
      const able = [...spots.keys()].filter((id) => !fallen.includes(id) || ["scarred", "recovered"].includes(FATES[fallen.indexOf(id) % FATES.length]!));
      for (const id of able) expect(apart(troupe.at(last + 30).get(id)!, spots.get(id)!)).toBeLessThan(0.1);
    }
  });

  it("has several at it at once, so that six who have something are done in 16 seconds and ten in 42", () => {
    for (const [people, seconds] of [[6, 16], [10, 42]] as const) {
      const last = field(people, 0).troupe.bring(0).at(-1)?.at ?? Infinity;
      expect(last, `${people} people`).toBeLessThan(seconds);
    }
  });

  // In two bands of 600 like these somebody once waited over a minute for another at the pile: number 18 of seven people and 36 of six, one of whom fell.
  it.each([[5, 0, [0, 1, 2, 3, 4, 5]], [6, 1, [36]], [7, 0, [18]], [7, 2, [23]]] as const)("has nobody of %i, %i having fallen, wait long for another who stands in their way there, however wide each of them is", (people, fell, bands) => {
    for (const band of bands) {
      // Whoever throws something down needs more room for it than on their way.
      const take: Rooms = (id, poses) => (poses.some(isDown) ? LYING : roundRoom((poses.some(({ clip }) => THROWS.includes(clip)) ? 0.45 : 0.3) + 0.2 * fractionOf(`${band} ${id}`), 1.75));
      const brings = `f${people - 1 - (band % (people - fell))}`;
      const { troupe, spots, fallen } = field(people, fell, { brings, take });
      const { answers } = troupe.deal({ isServed: true, pays: true, brings }, 0)!;
      const last = troupe.bring(answers).at(-1)!.at;
      expect(last - answers, `band ${band}`).toBeLessThan(35);
      for (const [id, spot] of spots) if (!fallen.includes(id)) expect(apart(troupe.at(last + 15).get(id)!, spot), `${id} of band ${band}`).toBeLessThan(0.1);
    }
  });

  it("empties their arms: they walk there with them full and go home with them free", () => {
    const { troupe, loads } = field(5, 0);
    const [bearer] = [...loads].find(([, { inArms }]) => inArms !== null)!;
    const isLoaded = (now: number) => troupe.at(now).get(bearer)!.pose.loaded ?? false;
    expect(isLoaded(0)).toBe(true);
    const { at } = troupe.bring(0).find(({ by, fromArms }) => by === bearer && fromArms)!;
    expect(isLoaded(at - 0.1)).toBe(true);
    expect(isLoaded(at + 0.1)).toBe(false);
    expect(isLoaded(at + 30)).toBe(false);
  });

  it("asks nothing of whoever has nothing, but that whoever is beside a fallen one goes home", () => {
    const { troupe, spots } = field(4, 1, { loot: false });
    troupe.attend("f0", 0);
    troupe.tell("f0", "dead", 5);
    expect(troupe.bring(10)).toEqual([]);
    for (const [id, spot] of spots) expect(apart(troupe.at(25).get(id)!, spot)).toBeLessThan(0.1);
  });
});

describe("dealing with whoever had the mission done", () => {
  it("brings them what they asked for in both arms, and they pay into the chest and take it", () => {
    const scene = field(6, 2, { brings: "f3" });
    const { troupe, client } = scene;
    const { answers, pays, passes, over } = troupe.deal({ isServed: true, pays: true, brings: "f3" }, 0)!;
    const isLoaded = (now: number) => troupe.at(now).get("f3")!.pose.loaded ?? false;
    expect(between(roomOf(troupe.at(answers).get("f3")!), roomThere(UP, client))).toBeLessThan(IN_REACH);
    expect(isLoaded(answers)).toBe(true);
    expect(pays.length).toBeGreaterThan(0);
    for (const { by, at } of pays) {
      expect(by).toBe("client");
      expect(at).toBeGreaterThan(answers);
      expect(at).toBeLessThan(passes!.at);
    }
    expect(passes).toMatchObject({ from: "f3" });
    expect(isLoaded(passes!.at + 0.1)).toBe(false);
    expect(over).toBeGreaterThan(passes!.at);
    // The others throw down what they have as soon as the client has answered, and whoever dealt with them goes home after.
    const thrown = troupe.bring(answers);
    expect(new Set(thrown.map(({ by }) => by))).toEqual(new Set([...scene.loads.keys()]));
    expect(freeRound(scene, 0, answers)).toBeGreaterThan(-LEEWAY);
    expect(freeRound(scene, over, thrown.at(-1)!.at + 10)).toBeGreaterThan(-LEEWAY);
    expect(apart(troupe.at(over + 30).get("f3")!, scene.spots.get("f3")!)).toBeLessThan(0.1);
    expect(troupe.at(over + 30).get("client")).toMatchObject({ x: client.x, z: client.z });
  });

  it("brings them what they came for only to take home, and they take it and pay nothing", () => {
    const { troupe, client } = field(6, 2, { brings: "f3" });
    const { answers, pays, passes, over } = troupe.deal({ isServed: true, pays: false, brings: "f3" }, 0)!;
    expect(pays).toEqual([]);
    expect(passes!.at).toBeGreaterThan(answers);
    const lifted = (id: string, now: number) => troupe.at(now).get(id)!.pose;
    expect(lifted("f3", passes!.at + 0.1).loaded ?? false).toBe(false);
    for (let now = answers; now < over; now += 0.1) expect(["empty-pocket", "refuse"]).not.toContain(lifted("client", now).clip);
    expect(troupe.at(over + 5).get("client")).toMatchObject({ x: client.x, z: client.z });
  });

  it("has somebody with their arms free tell them where there is nothing to give, and they pay or refuse", () => {
    for (const pays of [true, false]) {
      const { troupe, loads, client } = field(6, 2);
      const deal = troupe.deal({ isServed: pays, pays, brings: null }, 0)!;
      expect(deal.passes).toBeNull();
      expect(deal.pays.length > 0).toBe(pays);
      const [teller, ...more] = [...troupe.at(deal.answers - 0.1)].filter(([id, stance]) => id !== "client" && apart(stance, client) < 1.6);
      expect(more).toEqual([]);
      expect(loads.get(teller![0])?.inArms ?? null).toBeNull();
      expect(teller![1].pose.clip === "talk" || teller![1].pose.over?.some(({ clip }) => clip === "talk")).toBe(true);
    }
  });

  it("has them answer though nobody can walk up to them, and does nothing where nobody had it done", () => {
    const { answers, over } = field(2, 2).troupe.deal({ isServed: false, pays: false, brings: null }, 3)!;
    expect(answers).toBeGreaterThanOrEqual(3);
    expect(over).toBeGreaterThan(answers);
    expect(field(3, 0, { isAwaited: false }).troupe.deal({ isServed: true, pays: true, brings: null }, 0)).toBeNull();
  });
});

describe("having nothing to declare", () => {
  const played = ({ pose }: Stance) => [pose.clip, ...(pose.over ?? []).map(({ clip }) => clip)];
  /** How long it takes to ask, in seconds. */
  const ASKING = 2;
  const from = (scene: Field) => scene.troupe.declare(ASKING, 0)!;

  it("has whoever leads come up to the desk and say no, then all look at the sky, whatever they carry, until it is stamped", () => {
    // Every other one has something in both arms, the leader has not.
    const scene = field(6, 0, { declared: true });
    const { asked, stamped, over } = from(scene);
    const speaker = scene.troupe.at(stamped).get("f0")!;
    expect(apart(speaker, scene.customs)).toBeLessThan(2);
    expect(apart(speaker, scene.spots.get("f0")!)).toBeGreaterThan(1);
    const watched = Array.from({ length: Math.round(stamped / LOOK) }, (_, index) => scene.troupe.at(index * LOOK));
    expect(watched.findIndex((all) => played(all.get("f0")!).includes("refuse")) * LOOK).toBeGreaterThanOrEqual(asked + ASKING);
    // The question falls as they come up, not once they have stood there for a while.
    expect(apart(scene.troupe.at(asked).get("f0")!, scene.customs)).toBeGreaterThan(apart(speaker, scene.customs));
    const before = scene.troupe.at(stamped - 0.5);
    for (const [id, { inArms }] of scene.loads) expect(played(before.get(id)!), id).toContain(inArms === null ? "look-up" : "carry-look-up");
    expect(scene.troupe.at(stamped).get("customs")!.pose.clip).toBe("stamp");
    expect(over).toBeGreaterThan(stamped);
    expect(freeRound(scene, 0, over)).toBeGreaterThan(-LEEWAY);
  });

  it("has another speak where the leader fell, or has their arms full", () => {
    for (const scene of [field(4, 1, { declared: true }), field(4, 0, { declared: true, brings: "f0" })]) {
      const { stamped } = from(scene);
      const [nearest] = [...scene.troupe.at(stamped)].filter(([id]) => id !== "customs").toSorted(([, one], [, other]) => apart(one, scene.customs) - apart(other, scene.customs));
      expect(nearest![0]).not.toBe("f0");
      expect(scene.loads.get(nearest![0])?.inArms).toBeNull();
    }
  });

  it("goes on at once where nobody is on their feet, and is nothing where nobody asks", () => {
    expect(from(field(2, 2, { declared: true }))).toEqual({ asked: 0, stamped: 0, over: 0 });
    expect(field(3, 0).troupe.declare(ASKING, 0)).toBeNull();
  });

  it("lets the loot be brought after it, by whoever spoke too, and has whoever asked go on sitting there", () => {
    const scene = field(5, 0, { declared: true });
    const { over } = from(scene);
    const last = scene.troupe.bring(over).at(-1)!.at;
    expect(freeRound(scene, over, last + 10)).toBeGreaterThan(-LEEWAY);
    for (const [id, spot] of scene.spots) expect(apart(scene.troupe.at(last + 30).get(id)!, spot), id).toBeLessThan(0.1);
    scene.troupe.settle(new Map(), last + 31);
    expect(scene.troupe.at(last + 32).get("customs")!.pose.clip).toBe(AT_DESK.clip);
  });
});

describe("rising a level", () => {
  it("happens one after another, each in their place with nobody passing them", () => {
    const { troupe, spots } = field(8, 0);
    const from = troupe.bring(0).at(-1)!.at;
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
  const known = new Troupe(members, { chest: null, pile: null, desk: null }, new Map(), { walker, rooms, laid: NOTHING_LAID });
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

  it("is walked round by those who come to help and those who bring what they found", () => {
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
    watch(Math.max(...troupe.bring(now).map(({ at }) => at)) + 8);
    expect(least).toBeGreaterThan(-LEEWAY);
  });

  it("stays in the hands of those whose bodies have none of the camp's moves", () => {
    const { troupe } = field(3, 2, { hasMoves: false, laid: ARMED });
    expect(troupe.at(0).get("f0")!.putDown).toBeUndefined();
  });
});

describe("having all of it over at once", () => {
  it("leaves everybody as they will be in the end, whatever they were at", () => {
    const slow = field(8, 4, { loot: false });
    const fates = new Map(slow.fallen.map((id, index): [string, Fate] => [id, FATES[index]!]));
    for (const [id, fate] of fates) slow.troupe.tell(id, fate, 0);
    slow.troupe.bring(0);
    const quick = field(8, 4, { loot: false });
    quick.troupe.attend("f0", 0);
    quick.troupe.settle(fates, 1.3);
    const [patient, hurried] = [slow.troupe.at(30), quick.troupe.at(1.4)];
    for (const [id, stance] of hurried) {
      expect(apart(stance, patient.get(id)!), id).toBeLessThan(0.1);
      expect(stance.pose, id).toEqual(patient.get(id)!.pose);
      expect(stance.putDown, id).toBeUndefined();
    }
  });

  it("leaves nobody of the band with full arms, and whoever had the mission done with what they asked for, if they have it", () => {
    for (const has of [true, false]) {
      const { troupe } = field(6, 0, { brings: "f3" });
      troupe.deal({ isServed: true, pays: true, brings: "f3" }, 0);
      troupe.settle(new Map(), 1, has);
      const stances = troupe.at(1.1);
      expect([...stances].filter(([id, { pose }]) => id !== "client" && pose.loaded === true)).toEqual([]);
      const { client: empty } = Object.fromEntries(field(6, 0).troupe.at(0));
      expect(stances.get("client")!.pose.clip === empty!.pose.clip).toBe(!has);
    }
  });
});
