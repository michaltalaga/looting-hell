import type { Fate } from "../../../application/view/viewModel";
import type { Footing } from "../../battle/babylon/footwork";
import type { Room } from "../../battle/room/room";
import { between, turning } from "../../battle/room/room";
import { SAME_PLACE } from "../../camp/onFoot/goings";
import type { Act, Stance } from "../../camp/onFoot/performer";
import { Performer } from "../../camp/onFoot/performer";
import { clearSteps } from "../../camp/onFoot/clearSteps";
import { firstFree, placesRound } from "../../camp/onFoot/placesRound";
import type { FreePlace, PlaceTaken } from "../../camp/onFoot/placesRound";
import { emptyHanded, laidBeside, NOTHING_LAID, takesUp } from "../../camp/onFoot/layingDown";
import type { Laid } from "../../camp/onFoot/layingDown";
import { FREE, posesIn, roomDuring, roomThere, STANDS, STROLL, TURNS, WALKS } from "../../camp/onFoot/rooms";
import type { Rooms } from "../../camp/onFoot/rooms";
import type { Trip } from "../../camp/onFoot/takingTurns";
import { takingTurns } from "../../camp/onFoot/takingTurns";
import { endOf, stays, walks } from "../../camp/onFoot/walking";
import type { Walker } from "../../camp/onFoot/walking";
import { apart } from "../../camp/onFoot/wayRound";
import type { GroundPoint, Standing } from "../../camp/road/ground";
import { besideOf, turnToward } from "../../camp/road/ground";
import type { Pose } from "../../camp/road/poses";
import { POSES } from "../../camp/road/poses";
import { clings, emptiesPockets, exults, getsUp, goesLimp, isUpAfter, kneels, LASTS, lies, rises } from "./acts";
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

/** Where a comrade kneels: beside the chest of the fallen one, as near as this and no further than that, or a little up or down from it, in metres. Whoever gets up with something long, such as an arquebus, needs them as far off as 1.5 m. */
const BESIDE = { nearest: 0.5, furthest: 1.6, step: 0.05, along: [-0.3, -0.45, -0.15, -0.6, 0] } as const;
/** How many rounds of steps somebody takes a second: to a fallen comrade, with full pockets, and where many wait to empty theirs. */
const PACE = { worried: 1.25, laden: 1.05, queueing: 1.3 } as const;
/** From this many on, they are many. */
const QUEUE = 6;
/** What a fallen fighter held lies along one side of them, and what a comrade lays down as they kneel wherever there is room for it, to their right if there is, in degrees from the way they face. */
const LIES = { alongside: [-90, 90], round: [-90, -120, -60, 180, -150, 150, 90, 120, 60] } as const;
/** What is on its way to the ground is looked at so often, in seconds. */
const LAID_AT = 0.1;
/** Whoever stands within this of a place, in metres, is there, and needn't take a step to it. */
const THERE = 0.04;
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
  private readonly laid: Laid;
  /** Null where they bring nothing home. */
  private readonly chest: Chest | null;
  /** Those who fell, each with what they held on the ground beside them. */
  private readonly lying = new Map<string, Lying>();

  constructor(members: readonly Member[], chest: Chest | null, walker: Walker, rooms: Rooms, laid: Laid = NOTHING_LAID) {
    this.members = new Map(members.map((member) => [member.id, member]));
    this.chest = chest;
    this.walker = walker;
    this.rooms = rooms;
    this.laid = laid;
    this.layDown(members.filter(({ fell }) => fell));
    this.performers = new Map(members.map((member) => [member.id, new Performer(this.settled(member, member.fate))]));
    for (const { id, fate } of members) if (fate) this.fates.set(id, fate);
  }

  /** Finds out beforehand how much room everybody takes at the chest, so that nothing stands still for it once they go. */
  measure(): void {
    if (this.chest) { for (const id of this.members.keys()) this.roomAtChest(id); }
  }

  /** How far to a side of the road's middle what fell from anybody's hands reaches, in metres. */
  get halfWide(): number {
    return Math.max(0, ...[...this.lying].flatMap(([id, { laid }]) => (laid ? roomThere(this.laid(id), laid) : []).flatMap(({ from, to, reach }) => [Math.abs(from.x) + reach, Math.abs(to.x) + reach])));
  }

  at(now: number): ReadonlyMap<string, Stance> {
    return new Map([...this.performers].map(([id, performer]) => [id, performer.at(now)]));
  }

  /** The nearest one on their feet goes to a fallen fighter, who clings to life, and kneels; says when they are there. */
  attend(fallenId: string, now: number): number {
    const fallen = this.lying.get(fallenId);
    if (!fallen || this.fates.has(fallenId)) return 0;
    this.performerOf(fallenId).instead(now, clings(fallen));
    const comrade = this.nearest(fallen.spot, now);
    if (!comrade) return 0;
    const performer = this.performerOf(comrade);
    const place = this.besideFallen(fallenId, comrade, now);
    const footings = this.walk(comrade, performer.at(now), place, PACE.worried, now);
    this.beside.set(comrade, fallenId);
    const kneelsAt = endOf(footings, place);
    const [down, busy] = kneels(kneelsAt, this.besideTheir(comrade, kneelsAt, [this.bodyOf(fallenId), ...this.takenBut([comrade], now)]));
    performer.instead(now, walks(footings), down, busy);
    return walks(footings).lasts + down.lasts;
  }

  /** A fallen fighter meets their fate; says for how long that is seen before it may be put into words, and how long all of it lasts, in seconds. */
  tell(fallenId: string, fate: Fate, now: number): { readonly wordless: number; readonly lasts: number } {
    const fallen = this.lying.get(fallenId);
    if (!fallen || this.fates.has(fallenId)) return { wordless: 0, lasts: 0 };
    this.fates.set(fallenId, fate);
    const kind = fate === "dead" ? "dead" : "living";
    const met = this.performerOf(fallenId).instead(now, meets(fallen, fate));
    for (const [comrade, other] of this.beside) {
      if (other !== fallenId) continue;
      const performer = this.performerOf(comrade);
      performer.instead(now, ...rises(performer.at(now), BOWED[kind]));
      // One who lives gets up themselves; nobody walks away from the dead.
      if (kind === "living") this.goBack(comrade, now);
    }
    const over = isUpAfter(fate) && fallen.laid ? this.armAgain(fallenId, fallen.laid) : met;
    return { wordless: WORDLESS[kind], lasts: over - now };
  }

  /** Somebody who has got up takes up again what fell from their hands, and turns to whoever looks on; says when they hold it. */
  private armAgain(id: string, laid: Standing): number {
    const performer = this.performerOf(id);
    const up = performer.freeAt;
    const steps = apart(performer.at(up), laid) < THERE ? [] : this.walk(id, performer.at(up), laid, PACE.worried, up);
    if (steps.length > 0) {
      const stepsUp = walks(steps);
      performer.thereafter(up, { ...stepsUp, at: (seconds) => emptyHanded(stepsUp.at(seconds), laid) });
    }
    const armed = performer.thereafter(up, takesUp(endOf(steps, laid), laid));
    performer.thereafter(armed, walks(this.walk(id, performer.at(armed), this.homeOf(id), PACE.laden, armed)));
    return armed;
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

  /** The room somebody takes now, with what they have laid on the ground. */
  private roomNow(id: string, now: number): Room {
    const at = this.performerOf(id).at(now);
    return at.putDown ? [...roomThere(this.rooms(id, [bare(at.pose)]), at), ...roomThere(this.laid(id), at.putDown)] : roomThere(this.rooms(id, [at.pose]), at);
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
      this.performerOf(member.id).instead(now, stays(this.settled(member, fate ?? null), 0));
    }
  }

  private get freeAt(): number {
    return Math.max(0, ...[...this.performers.values()].map(({ freeAt }) => freeAt));
  }

  /** Those who can walk now. */
  private get able(): readonly string[] {
    return [...this.members.values()].filter(({ id, fell }) => {
      const fate = this.fates.get(id);
      return !fell || (fate !== undefined && isUpAfter(fate));
    }).map(({ id }) => id);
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
  private besideFallen(fallenId: string, comrade: string, now: number): Standing {
    const { spot } = this.lying.get(fallenId) as Lying;
    const kneeling = this.rooms(comrade, KNEELS, "hands");
    const steps = Array.from({ length: Math.round((BESIDE.furthest - BESIDE.nearest) / BESIDE.step) + 1 }, (_, step) => BESIDE.nearest + step * BESIDE.step);
    const sides = [1, -1].toSorted((one, other) => besideOf(spot, { x: other, out: 0, turn: 0 }).z - besideOf(spot, { x: one, out: 0, turn: 0 }).z);
    const places = sides.flatMap((side) => steps.flatMap((across) => BESIDE.along.map((out) => {
      const place = besideOf(spot, { x: side * across, out, turn: 0 });
      return { ...place, turn: turnToward(place, besideOf(spot, { x: 0, out, turn: 0 })) };
    })));
    return firstFree(places, kneeling, [this.bodyOf(fallenId), ...this.takenBut([comrade], now)])?.place ?? spot;
  }

  /** The room a fallen fighter's body takes, whatever their fate has it do. */
  private bodyOf(id: string): Room {
    const lying = this.lying.get(id);
    return lying ? this.bodyIn(id, lying) : [];
  }

  private bodyIn(id: string, lying: Lying): Room {
    return [clings(lying), goesLimp(lying), getsUp(lying, "recovered")].flatMap((act) => roomDuring(act, (pose) => this.rooms(id, [lying.laid ? bare(pose) : pose])));
  }

  /** Everybody who fell lies there, and beside them what fell from their hands, unless they hold nothing or go on holding it. */
  private layDown(fallen: readonly Member[]): void {
    for (const { id, spot, hasMoves } of fallen) this.lying.set(id, { spot, hasMoves, laid: hasMoves && this.laid(id).length > 0 ? spot : null });
    let things: readonly Room[] = [];
    for (const { id } of fallen) {
      const lying = this.lying.get(id) as Lying;
      if (!lying.laid) continue;
      const laid = this.besideThemselves(id, lying, things);
      this.lying.set(id, { ...lying, laid });
      things = [...things, roomThere(this.laid(id), laid)];
    }
  }

  /** Where a fallen fighter stands to take up what fell from their hands: it lies along one side of them, the viewer's if there is room, clear of them, of everybody else and of these things. */
  private besideThemselves(id: string, lying: Lying, things: readonly Room[]): Standing {
    const { spot } = lying;
    const others = [...this.members.values()].filter((other) => other.id !== id).map((other) => (other.fell ? this.bodyOf(other.id) : roomThere(this.rooms(other.id, STANDS), other.spot)));
    const taken = [...(this.chest ? [this.chest.room()] : []), ...others, ...things];
    const sides = LIES.alongside.map((way) => spot.turn + way).toSorted((one, other) => Math.abs(one) - Math.abs(other));
    return freest(sides.map((turn) => laidBeside(spot, [turn], this.laid(id), [this.bodyIn(id, { ...lying, laid: { ...spot, turn } }), ...taken]))).place;
  }

  /** Where a comrade who kneels there lays down what they hold: as near to them as can be, clear of them and of all this, on its way to the ground too. */
  private besideTheir(comrade: string, there: Standing, taken: readonly Room[]): Standing {
    const themselves = roomThere(this.rooms(comrade, KNEELS), there);
    return freest(LIES.round.map((way) => {
      const { place, free } = laidBeside(there, [there.turn + way], this.laid(comrade), [themselves, ...taken]);
      const onItsWay = this.onItsWay(comrade, kneels(there, place)[0]);
      return { place, free: Math.min(free, ...taken.map((room) => between(onItsWay, room))) };
    })).place;
  }

  /** The room that takes which somebody holds, as they lay it down. */
  private onItsWay(id: string, down: Act): Room {
    return Array.from({ length: Math.floor(down.lasts / LAID_AT) + 1 }, (_, look) => down.at(look * LAID_AT)).flatMap((stance) => this.laid.onItsWay(id, stance));
  }

  /** Somebody in their place with nothing going on: a fallen one as their fate has left them, or as they fell while it isn't known. */
  private settled({ id, spot, hasMoves }: Member, fate: Fate | null): Stance {
    const lying = this.lying.get(id);
    if (!lying) return { ...spot, pose: POSES.stand };
    if (!fate) return lies(lying);
    if (isUpAfter(fate) && hasMoves) return { ...this.homeOf(id), pose: POSES.stand };
    const last = meets(lying, fate);
    return last.at(last.lasts);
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

/** The first of these places that is free, or else the one nearest to being so. */
const freest = (places: readonly FreePlace[]): FreePlace => places.find(({ free }) => free >= FREE) ?? places.reduce((one, other) => (other.free > one.free ? other : one));

/** How somebody holds themselves, but for what they hold. */
const bare = (pose: Pose): Pose => ({ ...pose, holds: false });

/** What befalls a fallen fighter. */
const meets = (lying: Lying, fate: Fate): Act => (fate === "dead" ? goesLimp(lying) : getsUp(lying, fate));
