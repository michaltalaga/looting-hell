import type { Fate } from "../../../application/view/viewModel";
import type { Footing } from "../../battle/babylon/footwork";
import type { Room } from "../../battle/room/room";
import { between, turning } from "../../battle/room/room";
import type { Act, Stance } from "../../camp/onFoot/performer";
import { Performer } from "../../camp/onFoot/performer";
import { clearSteps } from "../../camp/onFoot/clearSteps";
import { firstFree, placesRound } from "../../camp/onFoot/placesRound";
import type { PlaceTaken } from "../../camp/onFoot/placesRound";
import { FREE, posesIn, roomDuring, roomThere, STANDS, STROLL, TURNS, WALKS } from "../../camp/onFoot/rooms";
import type { Rooms } from "../../camp/onFoot/rooms";
import type { Trip } from "../../camp/onFoot/takingTurns";
import { takingTurns } from "../../camp/onFoot/takingTurns";
import { endOf, stays, walks } from "../../camp/onFoot/walking";
import type { Walker } from "../../camp/onFoot/walking";
import { apart } from "../../camp/onFoot/wayRound";
import type { GroundPoint, Standing } from "../../camp/road/ground";
import { besideOf, turnToward } from "../../camp/road/ground";
import { POSES } from "../../camp/road/poses";
import { clings, emptiesPockets, exults, getsUp, goesLimp, kneels, LASTS, lies, rises } from "./acts";
import type { Lying } from "./acts";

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

/** The chest the band's loot goes into: where it stands, and the room it takes. */
export interface Chest {
  readonly at: Standing;
  readonly room: () => Room;
}

/** Somebody's hand opens over the chest: who, and when. */
export interface Throw {
  readonly by: string;
  readonly at: number;
}

/** Places nearer to each other than this are one, in metres. */
const SAME_PLACE = 0.2;
/** Where a comrade kneels: beside the chest of the fallen one, as near as this and no further than that, or a little up or down from it, in metres. Whoever gets up with something long, such as an arquebus, needs them as far off as 1.5 m. */
const BESIDE = { nearest: 0.5, furthest: 1.6, step: 0.05, along: [-0.3, -0.45, -0.15, -0.6, 0] } as const;
/** How many rounds of steps somebody takes a second: to a fallen comrade, with full pockets, and where many wait to empty theirs. */
const PACE = { worried: 1.25, laden: 1.05, queueing: 1.3 } as const;
/** From this many on, they are many. */
const QUEUE = 6;
/** A comrade already beside somebody else is as good as this much further off, in metres. */
const RATHER_NOT = 4;
/** How long the dead lie limp, and the living move, before their fate is put into words, and how long a comrade stays bowed over them, in seconds. */
const WORDLESS = { dead: 2.1, living: 0.75 } as const;
const BOWED = { dead: 2.6, living: 0.3 } as const;
/** When, in the move that empties a pocket, the hand opens over the chest, in seconds. */
const HAND_OPENS = [1.02, 2.14] as const;
/** The ways one may stand from the chest to throw something in, in degrees: behind it and at its ends, as the viewer looks at it from its front. */
const ROUND_CHEST = [180, 160, 200, 140, 220, 120, 240, 100, 260, 80, 280] as const;
/** Whoever turns on the spot sways so far out of it, in metres. */
const SWAYS = 0.1;
/** Whoever rises a level waits for the one before for so long, or for less where there are many, in seconds. */
const NEXT_RISES = 1.5;
/** Whoever walks nearer than this to somebody, to their left or right, passes in front of them or behind them, in metres; and how often that is looked at, in seconds. */
const PASSING = 0.8;
const LOOKS_EVERY = 0.1;
const SOMEWHERE: Standing = { x: 0, z: 0, turn: 0 };
/** What somebody shows as they empty their pockets. */
const THROWS = posesIn(emptiesPockets(SOMEWHERE));
/** What somebody shows as they kneel down, and once they do. */
const KNEELS = kneels(SOMEWHERE).flatMap(posesIn);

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
  private readonly rooms: Rooms;
  /** Null where they bring nothing home. */
  private readonly chest: Chest | null;

  constructor(members: readonly Member[], chest: Chest | null, walker: Walker, rooms: Rooms) {
    this.members = new Map(members.map((member) => [member.id, member]));
    this.performers = new Map(members.map((member) => [member.id, new Performer(settled(member, member.fate))]));
    for (const { id, fate } of members) if (fate) this.fates.set(id, fate);
    this.chest = chest;
    this.walker = walker;
    this.rooms = rooms;
  }

  /** Finds out beforehand how much room everybody takes at the chest, so that nothing stands still for it once they go. */
  measure(): void {
    if (this.chest) { for (const id of this.members.keys()) this.roomAtChest(id); }
  }

  at(now: number): ReadonlyMap<string, Stance> {
    return new Map([...this.performers].map(([id, performer]) => [id, performer.at(now)]));
  }

  /** The nearest one on their feet goes to a fallen fighter, who clings to life, and kneels; says when they are there. */
  attend(fallenId: string, now: number): number {
    const fallen = this.members.get(fallenId);
    if (!fallen?.fell || this.fates.has(fallenId)) return 0;
    this.performers.get(fallenId)?.instead(now, clings(lyingOf(fallen)));
    const comrade = this.nearest(fallen.spot, now);
    if (!comrade) return 0;
    const performer = this.performerOf(comrade);
    const place = this.besideFallen(fallen, comrade, now);
    const footings = this.walk(comrade, performer.at(now), place, PACE.worried, now);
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
    const places = this.placesAt(chest, from);
    const trips = places.map((mine): Trip => {
      const { id, place } = mine;
      // Whoever may stand there meanwhile is gone round; the others are waited for.
      const others = places.filter((other) => other !== mine && between(other.room, mine.room) >= FREE).map(({ room }) => room);
      const there = this.walk(id, this.performerOf(id).at(from), place, pace, from, others);
      const back = this.walk(id, endOf(there, place), this.homeOf(id), pace, from, others);
      return { id, there, stays: LASTS.emptyPocket, back, rooms: { walking: this.rooms(id, WALKS), there: this.roomAtChest(id) } };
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

  /** Where everybody who throws something in stands for it, the nearest first. */
  private placesAt({ at, room }: Chest, now: number): readonly PlaceTaken[] {
    const nearestFirst = this.able.toSorted((a, b) => apart(this.spotOf(a), at) - apart(this.spotOf(b), at));
    const about = [...this.members.values()].map(({ id, spot }) => ({ of: id, room: this.able.includes(id) ? roomThere(this.rooms(id, STANDS), spot) : this.roomNow(id, now) }));
    return placesRound({ room: room(), middle: at, ways: ROUND_CHEST, about }, nearestFirst.map((id) => ({ id, from: this.spotOf(id), room: this.roomAtChest(id) })));
  }

  /** The room somebody takes who turns to the chest, throws something in, and turns away. */
  private roomAtChest(id: string): Room {
    return [...this.rooms(id, THROWS), ...turning(this.rooms(id, TURNS), SWAYS)];
  }

  private roomNow(id: string, now: number): Room {
    const at = this.performerOf(id).at(now);
    return roomThere(this.rooms(id, [at.pose]), at);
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
    performer.thereafter(from, walks(this.walk(id, performer.at(from), this.homeOf(id), PACE.laden, from)));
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

  private walk(id: string, from: Standing, to: Standing, rounds: number, now: number, others: readonly Room[] = []): readonly Footing[] {
    return clearSteps(this.walker, { id, room: this.rooms(id, WALKS), gait: { ...STROLL, rounds } }, from, to, [...this.takenBut([id], now), ...others]);
  }

  /** The room that is taken by all but these: by the others, both where they are and where they are going back to, and by the chest. */
  private takenBut(but: readonly string[], now: number): readonly Room[] {
    const others = [...this.members.values()].filter(({ id }) => !but.includes(id)).flatMap(({ id, spot }): readonly Room[] => {
      const there = this.roomNow(id, now);
      return !this.able.includes(id) || apart(this.performerOf(id).at(now), spot) < SAME_PLACE ? [there] : [there, roomThere(this.rooms(id, STANDS), spot)];
    });
    return [...(this.chest ? [this.chest.room()] : []), ...others];
  }

  /** Where a comrade kneels by a fallen fighter, facing them, near enough to lay hands on them and yet in nobody's way, theirs neither if they get up; on the side away from the viewer if there is room. */
  private besideFallen(fallen: Member, comrade: string, now: number): Standing {
    const { id, spot } = fallen;
    const kneeling = this.rooms(comrade, KNEELS, "hands");
    const lying = lyingOf(fallen);
    const body = [clings(lying), goesLimp(lying), getsUp(lying, "recovered")].flatMap((act) => roomDuring(act, (pose) => this.rooms(id, [pose])));
    const steps = Array.from({ length: Math.round((BESIDE.furthest - BESIDE.nearest) / BESIDE.step) + 1 }, (_, step) => BESIDE.nearest + step * BESIDE.step);
    const places = steps.flatMap((across) => BESIDE.along.flatMap((out) =>
      [across, -across].map((x) => {
        const place = besideOf(spot, { x, out, turn: 0 });
        return { ...place, turn: turnToward(place, besideOf(spot, { x: 0, out, turn: 0 })) };
      }).toSorted((one, other) => other.z - one.z)
    ));
    return firstFree(places, kneeling, [body, ...this.takenBut([id, comrade], now)])?.place ?? spot;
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
