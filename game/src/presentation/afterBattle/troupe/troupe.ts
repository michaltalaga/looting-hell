import type { Fate } from "../../../application/view/viewModel";
import type { Footing } from "../../battle/babylon/footwork";
import type { GroundPoint, Standing } from "../../camp/road/ground";
import { besideOf, turnToward } from "../../camp/road/ground";
import { POSES } from "../../camp/road/poses";
import { clings, emptiesPockets, exults, getsUp, goesLimp, kneels, LASTS, lies, rises, stays, walks } from "./acts";
import type { Lying } from "./acts";
import type { Act, Stance } from "./performer";
import { Performer } from "./performer";
import type { Trip } from "./takingTurns";
import { takingTurns } from "./takingTurns";
import type { Obstacle } from "./wayRound";
import { apart, wayRound } from "./wayRound";

/** Somebody on the field after the battle. */
export interface Member {
  readonly id: string;
  readonly fell: boolean;
  /** What became of one who fell, if it is known from the start. */
  readonly fate: Fate | null;
  readonly spot: Standing;
  /** Whether their body has the camp's moves. */
  readonly hasMoves: boolean;
}

/** Works out somebody's steps along a way: how many rounds of them they take in a second, and which way they turn at its end, in degrees. */
export type Walker = (id: string, from: Standing, way: readonly GroundPoint[], how: { readonly rounds: number; readonly turn: number }) => readonly Footing[];

/** Somebody's hand opens over the chest: who, and when. */
export interface Throw {
  readonly by: string;
  readonly at: number;
}

/** How near the middle of somebody standing one may walk, and how near the line of a body lying there, in metres. */
const CLEAR = { standing: 0.56, lying: 0.4, atChest: 0.62 } as const;
/** Places nearer to each other than this are one, in metres. */
const SAME_PLACE = 0.2;
/** How far a lying body reaches from its spot: its head behind, its feet ahead, in metres. */
const LYING = { head: -0.8, feet: 0.62 } as const;
/** Where a comrade kneels: beside the chest of the fallen one, on the side away from the viewer. */
const BESIDE = { across: 0.62, along: -0.3 } as const;
/** How many rounds of steps somebody takes a second: to a fallen comrade, with full pockets, and where many wait to empty theirs. */
const PACE = { worried: 1.25, laden: 1.05, queueing: 1.3 } as const;
/** From this many on, they are many. */
const QUEUE = 8;
/** A comrade already beside somebody else is as good as this much further off, in metres. */
const RATHER_NOT = 4;
/** How long the dead lie limp, and the living move, before their fate is put into words, and how long a comrade stays bowed over them, in seconds. */
const WORDLESS = { dead: 2.1, living: 0.75 } as const;
const BOWED = { dead: 2.6, living: 0.3 } as const;
/** When, in the move that empties a pocket, the hand opens over the chest, in seconds. */
const HAND_OPENS = [1.02, 2.14] as const;
/** How far the chest's middle line reaches to each side and how near to it one may walk, and where one stands to throw something in, from its middle, in metres. */
const CHEST = { reach: 0.37, clear: 0.53 } as const;
const ROUND_CHEST: readonly GroundPoint[] = [{ x: 0, z: 0.64 }, { x: -0.64, z: 0.64 }, { x: 0.64, z: 0.64 }, { x: -0.92, z: 0.02 }, { x: 0.92, z: 0.02 }];
/** One who has to wait for another at a place round the chest would rather go this much further to one that is free, in metres. */
const RATHER_FREE = 1.4;
/** Whoever rises a level waits for the one before for so long, or for less where there are many, in seconds. */
const NEXT_RISES = 1.5;
/** Whoever walks nearer than this to somebody, to their left or right, passes in front of them or behind them, in metres; and how often that is looked at, in seconds. */
const PASSING = 0.8;
const LOOKS_EVERY = 0.1;

/**
 * Everybody on the field once a battle is over: where each of them is and what they do, moment by moment. It draws
 * nothing. Each thing asked of them is acted out from then on, and the answer says how long that takes, in seconds.
 */
export class Troupe {
  private readonly members: ReadonlyMap<string, Member>;
  private readonly performers: ReadonlyMap<string, Performer>;
  private readonly fates = new Map<string, Fate>();
  /** Who is with which of the fallen. */
  private readonly beside = new Map<string, string>();
  private readonly walker: Walker;
  /** Where the chest stands, if they bring anything home. */
  private readonly chest: Standing | null;

  constructor(members: readonly Member[], chest: Standing | null, walker: Walker) {
    this.members = new Map(members.map((member) => [member.id, member]));
    this.performers = new Map(members.map((member) => [member.id, new Performer(settled(member, member.fate))]));
    for (const { id, fate } of members) if (fate) this.fates.set(id, fate);
    this.chest = chest;
    this.walker = walker;
  }

  at(now: number): ReadonlyMap<string, Stance> {
    return new Map([...this.performers].map(([id, performer]) => [id, performer.at(now)]));
  }

  /** The nearest one on their feet goes to a fallen fighter, who clings to life, and kneels; says when they are there. */
  attend(fallenId: string, now: number): number {
    const fallen = this.members.get(fallenId);
    if (!fallen?.fell || this.fates.has(fallenId)) return 0;
    this.performers.get(fallenId)?.instead(now, clings(lyingOf(fallen)));
    const place = besideFallen(fallen.spot);
    const comrade = this.nearest(place, now);
    if (!comrade) return 0;
    const performer = this.performerOf(comrade);
    const { footings } = this.walk(comrade, performer.at(now), place, PACE.worried, now);
    this.beside.set(comrade, fallenId);
    const [down, busy] = kneels(endOf(footings, place));
    performer.instead(now, walks(footings), down, busy);
    return walks(footings).lasts + down.lasts;
  }

  /** A fallen fighter meets their fate; says when it may be put into words. */
  tell(fallenId: string, fate: Fate, now: number): number {
    const fallen = this.members.get(fallenId);
    if (!fallen?.fell || this.fates.has(fallenId)) return 0;
    this.fates.set(fallenId, fate);
    const kind = fate === "dead" ? "dead" : "living";
    this.performers.get(fallenId)?.instead(now, meets(lyingOf(fallen), fate));
    for (const [comrade, other] of this.beside) {
      if (other !== fallenId) continue;
      const performer = this.performerOf(comrade);
      performer.instead(now, ...rises(performer.at(now), BOWED[kind]));
      // One who lives gets up themselves; nobody walks away from the dead.
      if (kind === "living") this.goBack(comrade, now);
    }
    return WORDLESS[kind];
  }

  /** Everybody who can walks to the chest, a few at a time, throws in what is in their pockets, and goes to their place; says when each hand opens. */
  emptyPockets(now: number): readonly Throw[] {
    const { chest } = this;
    if (!chest) return [];
    const from = Math.max(now, ...this.able.map((id) => this.performerOf(id).freeAt));
    const pace = this.able.length < QUEUE ? PACE.laden : PACE.queueing;
    const trips = this.placesRound(chest).map(({ id, turn }): Trip => {
      const place = placeAt(chest, turn);
      const others = [...ROUND_CHEST.keys()].filter((other) => other !== turn).map((other) => standsAt(placeAt(chest, other), CLEAR.atChest));
      const there = this.walk(id, this.performerOf(id).at(from), place, pace, from, others).footings;
      const at = endOf(there, place);
      const back = this.walk(id, at, this.homeOf(id), pace, from, others).footings;
      return { id, there, stays: LASTS.emptyPocket, back };
    });
    const starts = takingTurns(trips);
    const throws = trips.flatMap(({ id, there, back }, index) => {
      const start = from + (starts[index] ?? 0);
      const walked = walks(there);
      this.performerOf(id).thereafter(start, walked, emptiesPockets(walked.at(walked.lasts)), walks(back));
      return HAND_OPENS.map((opens) => ({ by: id, at: start + walked.lasts + opens }));
    });
    this.beside.clear();
    return throws.toSorted((a, b) => a.at - b.at);
  }

  /** Who throws something in, the nearest first, each at the place round the chest that is on their side. */
  private placesRound(chest: Standing): readonly { readonly id: string; readonly turn: number }[] {
    const taken = ROUND_CHEST.map(() => 0);
    return this.able.toSorted((a, b) => apart(this.spotOf(a), chest) - apart(this.spotOf(b), chest)).map((id) => {
      const far = (turn: number) => apart(this.spotOf(id), placeAt(chest, turn)) + RATHER_FREE * (taken[turn] ?? 0);
      const turn = [...taken.keys()].reduce((best, other) => (far(other) < far(best) ? other : best));
      taken[turn] = (taken[turn] ?? 0) + 1;
      return { id, turn };
    });
  }

  /** Whoever is still beside somebody goes back to their place; says when all are there. */
  goHome(now: number): number {
    for (const id of [...this.beside.keys()]) this.goBack(id, now);
    return this.freeAt;
  }

  /** Somebody leaves the one they are beside, once done there, for their own place. */
  private goBack(id: string, now: number): void {
    const performer = this.performerOf(id);
    const from = Math.max(now, performer.freeAt);
    performer.thereafter(from, walks(this.walk(id, performer.at(from), this.homeOf(id), PACE.laden, from).footings));
    this.beside.delete(id);
  }

  /** Those who can raise what they hold to the sky, one after another, each once back in their place with nobody walking past them any more; says when each does. */
  exult(ids: readonly string[], now: number, within: number): ReadonlyMap<string, number> {
    const next = Math.min(NEXT_RISES, within / Math.max(1, ids.length));
    const clear = ids.map((id) => ({ id, at: this.aloneAt(id, now) })).toSorted((a, b) => a.at - b.at);
    let from = now - next;
    return new Map(clear.map(({ id, at }) => {
      from = Math.max(from + next, at);
      const performer = this.performerOf(id);
      if (this.able.includes(id)) performer.thereafter(from, exults(performer.at(from)));
      return [id, from];
    }));
  }

  /** When somebody stands in their place and nobody passes in front of them or behind them any more. */
  private aloneAt(id: string, now: number): number {
    const performer = this.performerOf(id);
    const { x } = this.homeOf(id);
    const passing = [...this.performers.values()].filter((other) => other !== performer && other.freeAt > now);
    for (let at = this.freeAt; at > performer.freeAt; at -= LOOKS_EVERY) {
      if (passing.some((other) => at < other.freeAt && Math.abs(other.at(at).x - x) < PASSING)) return at + LOOKS_EVERY;
    }
    return Math.max(now, performer.freeAt);
  }

  /** Everybody is at once where they will be once all is told. */
  settle(fates: ReadonlyMap<string, Fate>, now: number): void {
    this.beside.clear();
    for (const member of this.members.values()) {
      const fate = fates.get(member.id);
      if (fate) this.fates.set(member.id, fate);
      this.performerOf(member.id).instead(now, stays(settled(member, fate ?? null), 0));
    }
  }

  private get freeAt(): number {
    return Math.max(0, ...[...this.performers.values()].map(({ freeAt }) => freeAt));
  }

  /** Those who can walk now. */
  private get able(): readonly string[] {
    return [...this.members.values()].filter(({ id, fell }) => !fell || this.fates.get(id) === "recovered" || this.fates.get(id) === "scarred").map(({ id }) => id);
  }

  private nearest(place: GroundPoint, now: number): string | null {
    const far = (id: string) => apart(this.performerOf(id).at(now), place) + (this.beside.has(id) ? RATHER_NOT : 0);
    return this.able.toSorted((a, b) => far(a) - far(b))[0] ?? null;
  }

  private walk(id: string, from: Standing, to: Standing, rounds: number, now: number, others: readonly Obstacle[] = []): { readonly footings: readonly Footing[] } {
    return { footings: this.walker(id, from, wayRound(from, to, [...this.obstacles(id, now), ...others]), { rounds, turn: to.turn }) };
  }

  /** What is in the way of one of them. */
  private obstacles(but: string, now: number): readonly Obstacle[] {
    const others = [...this.members.values()].filter(({ id }) => id !== but).flatMap((member): readonly Obstacle[] => {
      const { fell, id, spot } = member;
      if (fell && !this.able.includes(id)) return [{ from: along(spot, LYING.head), to: along(spot, LYING.feet), clear: CLEAR.lying }];
      // Both where they are and where they are going back to.
      const at = this.performerOf(id).at(now);
      return (apart(at, spot) < SAME_PLACE ? [spot] : [at, spot]).map((each) => standsAt(each, CLEAR.standing));
    });
    return [...(this.chest ? [aroundChest(this.chest)] : []), ...others];
  }

  private performerOf(id: string): Performer {
    const performer = this.performers.get(id);
    if (!performer) throw new Error(`${id} is not on the field`);
    return performer;
  }

  private spotOf(id: string): Standing {
    return (this.members.get(id) as Member).spot;
  }

  /** Where somebody stands once all is done: one who fell and got up looks at the viewer. */
  private homeOf(id: string): Standing {
    const { spot, fell } = this.members.get(id) as Member;
    return fell ? { ...spot, turn: 0 } : spot;
  }
}

const standsAt = (at: GroundPoint, clear: number): Obstacle => ({ from: at, to: at, clear });

const lyingOf = ({ spot, hasMoves }: Member): Lying => ({ spot, hasMoves });

/** What befalls a fallen fighter. */
const meets = (lying: Lying, fate: Fate): Act => (fate === "dead" ? goesLimp(lying) : getsUp(lying, fate));

/** Somebody in their place with nothing going on: a fallen one as their fate has left them, or as they fell while it isn't known. */
function settled(member: Member, fate: Fate | null): Stance {
  if (!member.fell) return { ...member.spot, pose: POSES.stand };
  const lying = lyingOf(member);
  if (!fate) return lies(lying);
  const last = meets(lying, fate);
  return last.at(last.lasts);
}

const along = (spot: Standing, out: number): GroundPoint => besideOf(spot, { x: 0, out, turn: 0 });

/** Beside a fallen fighter, facing them. */
function besideFallen(spot: Standing): Standing {
  const [one, other] = [1, -1].map((side) => besideOf(spot, { x: side * BESIDE.across, out: BESIDE.along, turn: 0 })) as [Standing, Standing];
  const place = one.z > other.z ? one : other;
  return { ...place, turn: turnToward(place, along(spot, BESIDE.along)) };
}

/** Where a walk ends. */
const endOf = (footings: readonly Footing[], bound: Standing): Standing => {
  if (footings.length === 0) return bound;
  const act = walks(footings);
  return act.at(act.lasts);
};

/** Where the next one stands who has something to throw in. */
function placeAt(chest: Standing, turn: number): Standing {
  const { x, z } = ROUND_CHEST[turn] as GroundPoint;
  const place = { x: chest.x + x, z: chest.z + z };
  return { ...place, turn: turnToward(place, { x: chest.x + x / 3, z: chest.z }) };
}

const aroundChest = ({ x, z }: Standing): Obstacle => ({ from: { x: x - CHEST.reach, z }, to: { x: x + CHEST.reach, z }, clear: CHEST.clear });
