import type { Footing } from "../../battle/babylon/footwork";
import type { Room } from "../../battle/room/room";
import { turning } from "../../battle/room/room";
import type { Act } from "../../camp/onFoot/performer";
import { placesRound } from "../../camp/onFoot/placesRound";
import type { PlaceTaken } from "../../camp/onFoot/placesRound";
import { posesIn, TURNS } from "../../camp/onFoot/rooms";
import type { Trip } from "../../camp/onFoot/takingTurns";
import { APART, Turns } from "../../camp/onFoot/takingTurns";
import { isSamePlace } from "../../camp/onFoot/samePlace";
import { endOf, standing, stays, walks } from "../../camp/onFoot/walking";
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
/** Whoever stands by the pile is reckoned with for so long, in seconds: until all have thrown down what they have. */
const UNTIL_ALL_HAVE = 60;
/** The ways one may stand from the pile to throw something onto it, in degrees: behind it and at its ends, as the viewer looks at it from its front. */
const ROUND_PILE = [180, 160, 200, 140, 220, 120, 240, 100, 260, 80, 280] as const;
/** Whoever turns on the spot sways so far out of it, in metres. */
const SWAYS = 0.1;
const SOMEWHERE: Standing = { x: 0, z: 0, turn: 0 };
/** What somebody shows as they empty their pockets, and as they throw something down. */
const THROWS = { pockets: posesIn(emptiesPockets(SOMEWHERE)), arms: posesIn(throwsDown(SOMEWHERE)) } as const;

/** How somebody goes to the pile and back again, and what they throw down there. */
interface Goes {
  readonly id: string;
  readonly there: Act;
  readonly throws: ReturnType<typeof throwsAll>;
  readonly back: readonly Footing[];
  readonly trip: Trip;
}

/** Somebody who is to go to their place, once they are done where they are and no sooner than this. */
interface Leaves {
  readonly id: string;
  readonly steps: readonly Footing[];
  readonly from: number;
}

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
   * They walk to the pile together, as many as have room there, and throw down what they have; then they go to their places
   * as the next ones come. Whoever was somewhere else goes to their place too, once done there. Says when each thing is let go of.
   */
  bring(now: number): readonly Thrown[] {
    const turns = new Turns();
    const goes = this.toThePile(now);
    const away = this.away(now).map((id) => ({ id, steps: this.stepsHome(id, now), from: now }));
    let from = now;
    const thrown = goes.flatMap((wave, index) => {
      const come = wave.map((one, turn) => this.comes(one, turns, Math.max(from + turn * APART, this.readyAt(one.id, now))));
      from = Math.max(...come.map(({ over }) => over));
      this.allLeave([...(index === 0 ? away : []), ...wave.map(({ id, back }) => ({ id, steps: back, from }))], turns);
      return come.flatMap((each) => each.thrown);
    });
    if (goes.length === 0) this.allLeave(away, turns);
    return thrown.toSorted((one, other) => one.at - other.at);
  }

  /** Somebody walks to the pile when it is their turn, throws down what they have, and stays there. */
  private comes({ id, there, throws, trip }: Goes, turns: Turns, from: number): { readonly thrown: readonly Thrown[]; readonly over: number } {
    const start = turns.after(from, trip).setsOff;
    const over = this.field.performerOf(id).thereafter(start, there, ...throws.acts, stays(standing(there.at(there.lasts)), 0));
    return { over, thrown: throws.opens.map(({ after, ...what }) => ({ ...what, by: id, at: start + there.lasts + after })) };
  }

  /** All of these go to their places, always the one next who can go the soonest: some stand in the way of others until they go themselves. */
  private allLeave(leaving: readonly Leaves[], turns: Turns): void {
    const left = new Set(leaving);
    for (let turn = 0;; turn += 1) {
      const [next] = [...left].map((one) => {
        const [from, trip] = [this.readyAt(one.id, one.from + turn * APART), this.homeward(one)];
        return { one, from, trip, setsOff: turns.wouldSetOff(from, trip) };
      }).toSorted((one, other) => one.setsOff - other.setsOff);
      if (!next) return;
      left.delete(next.one);
      const { id, steps } = next.one;
      this.field.performerOf(id).thereafter(turns.after(next.from, next.trip).setsOff, walks(steps, this.field.gaitOf(id)));
    }
  }

  private homeward({ id, steps }: Leaves): Trip {
    const walking = this.field.rooms(id, this.field.walking(id));
    return { id, there: steps, stays: 0, back: [], rooms: { walking, there: walking } };
  }

  /** How everybody goes there who has something to throw down, those together who have room there together. */
  private toThePile(now: number): readonly (readonly Goes[])[] {
    const pace = this.who.length < QUEUE ? PACE.usual : PACE.queueing;
    return this.places(now).map((wave) => wave.map((mine) => this.goes(mine, wave, pace, now)));
  }

  private goes({ id, place }: PlaceTaken, wave: readonly PlaceTaken[], pace: number, now: number): Goes {
    const { field } = this;
    const others = wave.filter((other) => other.id !== id).map((other) => other.room);
    const gait = field.gaitOf(id);
    const steps = field.steps(id, this.from(id, now), place, pace, now, others);
    const walking = field.rooms(id, field.walking(id));
    field.unburden(id);
    const there = walks(steps, gait);
    const stood = there.at(there.lasts);
    return {
      id,
      there,
      throws: throwsAll(this.loads.get(id) as Load, stood),
      back: field.steps(id, endOf(steps, place), field.homeOf(id), pace, now, others),
      trip: { id, there: steps, stays: UNTIL_ALL_HAVE, back: [], rooms: { walking, there: this.roomAtPile(id) } },
    };
  }

  private stepsHome(id: string, now: number): readonly Footing[] {
    return this.field.steps(id, this.from(id, now), this.field.homeOf(id), PACE.usual, now);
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
function throwsAll({ inArms, pockets }: Load, at: Standing): { readonly acts: readonly Act[]; readonly opens: readonly { readonly find: number; readonly fromArms: boolean; readonly after: number }[] } {
  const first = inArms === null ? [] : [throwsDown(at)];
  const since = first.reduce((sum, { lasts }) => sum + lasts, 0);
  const rounds = Math.ceil(pockets.length / HAND_OPENS.length);
  return {
    acts: [...first, ...Array.from({ length: rounds }, () => emptiesPockets(at))],
    opens: [
      ...(inArms === null ? [] : [{ find: inArms, fromArms: true, after: ARMS_OPEN }]),
      ...pockets.map((find, index) => ({ find, fromArms: false, after: since + Math.floor(index / HAND_OPENS.length) * LASTS.emptyPocket + (HAND_OPENS[index % HAND_OPENS.length] as number) })),
    ],
  };
}
