import type { Room } from "../../battle/room/room";
import { turning } from "../../battle/room/room";
import type { Act } from "../../camp/onFoot/performer";
import { placesRound } from "../../camp/onFoot/placesRound";
import type { PlaceTaken } from "../../camp/onFoot/placesRound";
import { posesIn, TURNS } from "../../camp/onFoot/rooms";
import type { Trip } from "../../camp/onFoot/takingTurns";
import { APART, Turns } from "../../camp/onFoot/takingTurns";
import { isSamePlace } from "../../camp/onFoot/samePlace";
import { endOf, walks } from "../../camp/onFoot/walking";
import type { Standing } from "../../camp/road/ground";
import { ARMS_OPEN, emptiesPockets, HAND_OPENS, LASTS, throwsDown } from "./acts";
import type { Field } from "./field";
import { PACE } from "./field";
import type { Load } from "./loads";
import type { Thing, Throw } from "./member";

/** One of the finds leaves somebody's hands, or both their arms. */
export interface Thrown extends Throw {
  readonly find: number;
  readonly fromArms: boolean;
}

/** From this many on who go there, they are many. */
const QUEUE = 6;
/** The ways one may stand from the pile to throw something onto it, in degrees: behind it and at its ends, as the viewer looks at it from its front. */
const ROUND_PILE = [180, 160, 200, 140, 220, 120, 240, 100, 260, 80, 280] as const;
/** Whoever turns on the spot sways so far out of it, in metres. */
const SWAYS = 0.1;
const SOMEWHERE: Standing = { x: 0, z: 0, turn: 0 };
/** What somebody shows as they empty their pockets, and as they throw something down. */
const THROWS = { pockets: posesIn(emptiesPockets(SOMEWHERE)), arms: posesIn(throwsDown(SOMEWHERE)) } as const;

/** Somebody's way, no sooner than `from`: what they do on it from its beginning to its end, how it is reckoned with by others, and what they throw down, so long after they set off, in seconds. */
interface Goes {
  readonly from: number;
  readonly acts: readonly Act[];
  readonly trip: Trip;
  readonly throws: ThrownAfter;
}

type ThrownAfter = readonly { readonly find: number; readonly fromArms: boolean; readonly after: number }[];

/** What the band carried out: whoever has something on them throws it onto a pile, one after another, and all go to their places. */
export class Bringing {
  private readonly field: Field;
  private readonly pile: Thing | null;
  private readonly loads: ReadonlyMap<string, Load>;

  constructor(field: Field, pile: Thing | null, loads: ReadonlyMap<string, Load>) {
    this.field = field;
    this.pile = pile;
    this.loads = loads;
  }

  /** Whoever has something to throw onto the pile. */
  get who(): readonly string[] {
    return this.pile ? this.field.able.filter((id) => this.loads.has(id)) : [];
  }

  /** The room somebody takes who turns to the pile, throws down what they have, and turns away. */
  roomAtPile(id: string): Room {
    const { inArms, pockets } = this.loads.get(id) as Load;
    const poses = [...(inArms === null ? [] : THROWS.arms), ...(pockets.length === 0 ? [] : THROWS.pockets)];
    return [...this.field.rooms(id, poses), ...turning(this.field.rooms(id, TURNS), SWAYS)];
  }

  /**
   * They walk to the pile, as many together as have room there, throw down what they have, and go to their places at once, so that
   * nobody waits for longer than somebody before them takes for that. Whoever was somewhere else goes to their place too, once done
   * there. Says when each thing is let go of.
   */
  bring(now: number): readonly Thrown[] {
    const turns = new Turns();
    const goes = [...this.away(now).map((id) => this.goesHome(id, now)), ...this.toThePile(now)];
    // Those who can go first are sent first, as their turns are reckoned from then on.
    const inTurn = goes.map((one, turn) => ({ ...one, from: Math.max(now + turn * APART, one.from) })).toSorted((one, other) => one.from - other.from);
    return inTurn.flatMap(({ from, acts, trip, throws }) => {
      const { setsOff } = turns.after(from, trip);
      this.field.performerOf(trip.id).thereafter(setsOff, ...acts);
      return throws.map(({ after, ...what }) => ({ ...what, by: trip.id, at: setsOff + after }));
    }).toSorted((one, other) => one.at - other.at);
  }

  private goesHome(id: string, now: number): Goes {
    const { field } = this;
    const steps = field.steps(id, this.from(id, now), field.homeOf(id), PACE.usual, now);
    const walking = field.rooms(id, field.walking(id));
    return { from: this.readyAt(id, now), acts: [walks(steps, field.gaitOf(id))], trip: { id, there: steps, stays: 0, back: [], rooms: { walking, there: walking } }, throws: [] };
  }

  /** How everybody goes there who has something to throw down, those together who have room there together. */
  private toThePile(now: number): readonly Goes[] {
    const pace = this.who.length < QUEUE ? PACE.usual : PACE.queueing;
    return this.places(now).flatMap((wave) => wave.map((mine) => this.goes(mine, wave, pace, now)));
  }

  private goes({ id, place }: PlaceTaken, wave: readonly PlaceTaken[], pace: number, now: number): Goes {
    const { field } = this;
    const others = wave.filter((other) => other.id !== id).map((other) => other.room);
    const gait = field.gaitOf(id);
    const steps = field.steps(id, this.from(id, now), place, pace, now, others);
    const walking = field.rooms(id, field.walking(id));
    field.unburden(id);
    const there = walks(steps, gait);
    const { acts, throws } = throwsAll(this.loads.get(id) as Load, there.at(there.lasts));
    const back = field.steps(id, endOf(steps, place), field.homeOf(id), pace, now, others);
    const stays = acts.reduce((sum, { lasts }) => sum + lasts, 0);
    return {
      from: this.readyAt(id, now),
      acts: [there, ...acts, walks(back, field.gaitOf(id))],
      trip: { id, there: steps, stays, back, rooms: { walking, there: this.roomAtPile(id) } },
      throws: throws.map(({ after, ...what }) => ({ ...what, after: there.lasts + after })),
    };
  }

  /** Whoever has nothing to throw down and is neither in their place nor on their way there. */
  private away(now: number): readonly string[] {
    const { field, who } = this;
    return field.able.filter((id) => !who.includes(id) && !isSamePlace(this.from(id, now), field.homeOf(id)));
  }

  /** When somebody is done with what they are at, and where they are then. */
  private readyAt(id: string, now: number): number {
    return Math.max(now, this.field.performerOf(id).freeAt);
  }

  private from(id: string, now: number): Standing {
    return this.field.performerOf(id).at(this.readyAt(id, now));
  }

  /** Where everybody who throws something down stands for it, those who are nearest first. */
  private places(now: number): readonly (readonly PlaceTaken[])[] {
    const { field, who, pile } = this;
    if (!pile) return [];
    const nearestFirst = who.toSorted((a, b) => field.far(a, pile.at, now) - field.far(b, pile.at, now));
    const about = [
      ...field.roomOfThings.map((taken) => ({ room: taken })),
      ...[...field.members.keys()].flatMap((id) => field.takenBy(id, now).map((room) => ({ of: id, room }))),
    ];
    return placesRound({ room: pile.room(), middle: pile.at, ways: ROUND_PILE, about }, nearestFirst.map((id) => ({ id, from: this.from(id, now), room: this.roomAtPile(id) })));
  }
}

/** All that somebody throws down who stands there: what is in their arms, then what is in their pockets, two things at a time; and how long after they begin each is let go of, in seconds. */
function throwsAll({ inArms, pockets }: Load, at: Standing): { readonly acts: readonly Act[]; readonly throws: ThrownAfter } {
  const first = inArms === null ? [] : [throwsDown(at)];
  const since = first.reduce((sum, { lasts }) => sum + lasts, 0);
  const rounds = Math.ceil(pockets.length / HAND_OPENS.length);
  return {
    acts: [...first, ...Array.from({ length: rounds }, () => emptiesPockets(at))],
    throws: [
      ...(inArms === null ? [] : [{ find: inArms, fromArms: true, after: ARMS_OPEN }]),
      ...pockets.map((find, index) => ({ find, fromArms: false, after: since + Math.floor(index / HAND_OPENS.length) * LASTS.emptyPocket + (HAND_OPENS[index % HAND_OPENS.length] as number) })),
    ],
  };
}
