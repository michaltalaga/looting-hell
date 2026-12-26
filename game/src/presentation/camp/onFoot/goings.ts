import { atOnce } from "../../battle/babylon/bitByBit";
import type { Steps } from "../../battle/babylon/bitByBit";
import { between, turning } from "../../battle/room/room";
import type { Room } from "../../battle/room/room";
import type { Arrangement, Placement } from "../road/arrangeBand";
import type { GroundPoint, Standing } from "../road/ground";
import { POSES } from "../road/poses";
import type { Pose } from "../road/poses";
import { bestOf, HARDLY, stepsTried, touchesOn } from "./clearSteps";
import type { Tried } from "./clearSteps";
import { bedRoom } from "./inTheWay";
import type { Act, Stance } from "./performer";
import { Performer } from "./performer";
import { firstFree, standsBy } from "./placesRound";
import type { Rooms } from "./rooms";
import { FREE, inTheWayOf, placed, roomThere, STANDS, WALKS } from "./rooms";
import type { Takes, Track } from "./takingTurns";
import { APART, LOOKS, taking, Turns } from "./takingTurns";
import { BED_MOVES, besideBed, getsInto, getsOutOf, goesDown, isLow, isLying, SIDES, standsUp } from "./upAndDown";
import type { Side } from "./upAndDown";
import { endOf, standing, stays, walks } from "./walking";
import type { Walker } from "./walking";
import type { Obstacle } from "./wayRound";
import { apart } from "./wayRound";

/** What whoever goes somewhere in the camp needs of it. */
export interface Paths {
  readonly walker: Walker;
  /** Whether somebody has all of these moves at hand; those they lack are made ready. */
  hasReady(id: string, moves: readonly string[]): boolean;
  /** How much room each of them takes, whatever they do. Where that has to be measured first, which takes a while, it says what it `knows` already. */
  readonly rooms: Rooms & { knows?(id: string, poses: readonly Pose[]): boolean };
  /** The room that all takes that stands there, besides beds and people. */
  things(): readonly Room[];
  /** Where nobody can walk, whatever stands there. */
  fences?(): readonly Obstacle[];
  /** How many rounds of steps whoever goes somewhere takes a second; a stroll unless told otherwise. */
  readonly rounds?: number;
}

/** A way that whoever goes along it keeps to, such as a road. */
export interface Kept {
  readonly start: Standing;
  /** The places to pass on it from where somebody is, as far as where they leave it for where they are bound. */
  readonly past: (from: GroundPoint, bound: GroundPoint) => readonly GroundPoint[];
}

const STROLL = 1.2;
/** So many ways to somebody's place are tried in a second, and before that as many rooms are measured: each takes a few ms, so that is about one for every picture. */
const TRIES_A_SECOND = 60;
const triesIn = (seconds: number): number => Math.max(1, Math.round(seconds * TRIES_A_SECOND));
/** Those who come in together wait for their turn in rows of so many before where one comes in, so far apart, in metres. */
const COMING_IN = { perRow: 5, rows: 6, apart: 1.3 } as const;
const HEADING_IN = 180;
/** Whoever turns on the spot has what they hold over whatever is low, and their feet come so far out of where they stand, in metres: hardly, or further, if they walk into something from there otherwise. */
const EMPTY_HANDED: readonly Pose[] = STANDS.map((pose) => ({ ...pose, holds: false }));
const SHUFFLES = [0.05, 0.25, 0.4] as const;
/** Each metre that somebody has to step aside from a bed's edge, as round whoever kneels there, is as bad as a way so many metres longer. */
const STEPS_ASIDE = 8;
/** Places nearer to each other than this are one, in metres. */
const SAME_PLACE = 0.2;
/** Whoever has come to their place is counted as on the move for this much longer, in seconds: until their last move has flowed into what they do there. */
const COMES_TO_REST = 0.5;
/** Where a room is put down that is said by where it lies in the camp. */
const HERE = { x: 0, z: 0, heading: 0 } as const;
const EVERYBODYS_MOVES: readonly string[] = [POSES.stand.clip, "walk"];

/** Somebody in the camp: where they belong, and how they get there. */
interface Goer {
  readonly bound: Placement;
  readonly performer: Performer;
  /** Whether they still have to be sent there. */
  readonly waits: boolean;
  /** When they leave what they were at, when they are on their feet and walk, when they come to their place, and when they have come to rest there. */
  readonly rises: number;
  readonly setsOff: number;
  readonly arrives: number;
  readonly rests: number;
  /** The bed they got up from to go there. */
  readonly leaves: Standing | null;
  /** The way they come into the camp by; null for whoever is there already. */
  readonly comesBy: Kept | null;
  /** When they are first seen: only once they have set off, if nobody can see them where they come from. */
  readonly appears: number;
  /** How they are while they are lent out, such as to carry a stretcher; null for whoever is their own master. */
  readonly lent: (() => Stance | null) | null;
}

/** A pose without what is laid over it. */
const byItself = ({ clip, holds, raised }: Pose): Pose => ({ clip, holds, raised });

/** How somebody is who is where they belong. */
export const inPlace = (at: Placement): Stance => standing(at, POSES[at.doing]);
const atRest = (bound: Placement): Goer => ({ bound, performer: new Performer(inPlace(bound)), waits: false, rises: -Infinity, setsOff: -Infinity, arrives: -Infinity, rests: -Infinity, leaves: null, comesBy: null, appears: -Infinity, lent: null });
const isAlike = (one: Placement, other: Placement): boolean => one.x === other.x && one.z === other.z && one.turn === other.turn && one.doing === other.doing;

/** Whether somebody goes somewhere now, or is about to: they do something else at every moment. */
const isMoving = ({ arrives }: Goer, now: number): boolean => now < arrives;

/** Whether somebody who was to go somewhere still is to go there, on their own. */
const isSameErrand = (goer: Goer, now: Goer | undefined): boolean => now !== undefined && now.waits && !now.lent && now.performer === goer.performer && isAlike(now.bound, goer.bound);

/** Whether nobody can see somebody yet, as they have still to come into the camp. */
const isYetToCome = ({ appears }: Goer, now: number): boolean => now < appears;

/** Somebody who is to be sent off anew: they come into the camp only then, if they haven't yet. */
const toBeSent = (goer: Goer, now: number): Goer => ({ ...goer, waits: true, appears: isYetToCome(goer, now) ? Infinity : goer.appears });

/** Somebody who is to be here from now on. */
const rebound = (goer: Goer, bound: Placement, now: number): Goer => ({ ...(isAlike(goer.bound, bound) ? goer : toBeSent(goer, now)), bound });

/**
 * Everybody in the camp as they are, moment by moment. Whoever is given another place gets to their feet, walks there round
 * what stands or lies in the way, and only then does what is done there. It draws nothing.
 */
export class Goings {
  private readonly paths: Paths;
  private readonly turns = new Turns();
  private goers: ReadonlyMap<string, Goer> = new Map();
  /** The same, once it is known how much room all of them take. */
  private knownOf: ReadonlyMap<string, Goer> | null = null;
  /** Where everybody belongs, and who is sent elsewhere for now. */
  private own: ReadonlyMap<string, Placement> = new Map();
  private readonly elsewhere = new Map<string, Placement>();
  private beds: readonly Standing[] = [];
  private now = 0;
  /** When the next one may set off at the soonest: people don't all get up at once. */
  private nextFrom = 0;
  /** Who would brush against somebody about to leave, and so lets them go first; and who that may be. */
  private readonly letsOthersGo = new Set<string>();
  private leaving: readonly string[] = [];
  /** Who is being sent off, and the looking for their way there. */
  private sending: { readonly goer: Goer; readonly steps: Steps<Goer | null> } | null = null;

  constructor(paths: Paths) {
    this.paths = paths;
  }

  /** Everybody is to be in these places from now on. They go there on foot, whoever is new from where one comes into the camp; with no such place, everybody is where they belong at once. */
  settle({ fighters, villagers, beds }: Arrangement, comesIn: GroundPoint | null): void {
    const before = this.goers;
    this.beds = beds;
    const all = [...fighters, ...villagers];
    this.own = new Map(all.map((own) => [own.id, own]));
    const bounds = all.map((own) => this.elsewhere.get(own.id) ?? own);
    if (!comesIn) {
      this.goers = new Map(bounds.map((bound) => {
        const goer = before.get(bound.id);
        return [bound.id, goer?.lent ? rebound(goer, bound, this.now) : atRest(bound)];
      }));
      return;
    }
    this.goers = new Map(bounds.flatMap((bound) => {
      const goer = before.get(bound.id);
      return goer ? [[bound.id, rebound(goer, bound, this.now)]] : [];
    }));
    for (const bound of all) if (!this.goers.has(bound.id)) this.goers = new Map([...this.goers, [bound.id, { ...atRest(bound), performer: new Performer(standing(this.entranceFor(bound.id, comesIn))), waits: true }]]);
  }

  /** Has these come in to where they belong, one after another, each by the way given for how manieth they are; nobody sees them before they set off. */
  comeIn(ids: readonly string[], by: (nth: number) => Kept): void {
    const comers = ids.flatMap((id) => this.goers.get(id) ?? []).filter(({ lent }) => !lent);
    this.goers = new Map([
      ...this.goers,
      ...comers.map((goer, nth): [string, Goer] => {
        const comesBy = by(nth);
        return [goer.bound.id, { ...atRest(goer.bound), performer: new Performer(standing(comesBy.start)), waits: true, comesBy, appears: Infinity }];
      }),
    ]);
  }

  /** Whether somebody has still to come in, whom nobody sees yet. */
  get isAnybodyToCome(): boolean {
    return [...this.goers.values()].some((goer) => !goer.lent && isYetToCome(goer, this.now));
  }

  /** Has whoever sets off from now on keep clear of something that goes these ways, starting now, and takes so much room; with none, nobody has to any more. */
  giveWayTo(id: string, tracks: readonly Track[], room: Room): void {
    this.turns.giveWayTo(id, tracks, room, this.now);
  }

  /** The room that everybody who is on the move, or about to be, will take for so many looks from now on, and where. */
  takesAhead(looks: number): readonly Takes[] {
    const movers = this.about().filter(({ waits, rests, lent }) => !lent && (waits || this.now < rests));
    return movers.map((goer) => this.takesOf(goer, looks));
  }

  /** Has whoever is already on their way past where something comes to stand look for another way from where they are: it takes this room. */
  standsInTheWay(room: Room): void {
    const there = taking(room)(HERE);
    const isInTheWayOf = (goer: Goer) => !goer.lent && !goer.waits && this.takesOf(goer, Math.ceil((goer.arrives - this.now) * LOOKS)).some((at) => at.meets(there));
    this.goers = new Map([...this.goers].map(([id, goer]) => [id, isMoving(goer, this.now) && isInTheWayOf(goer) ? toBeSent(goer, this.now) : goer]));
  }

  /** Sends somebody to do something elsewhere, on foot, until they are sent back to where they belong with null. */
  send(id: string, errand: Pick<Placement, "x" | "z" | "turn" | "doing"> | null): void {
    const [goer, own] = [this.goers.get(id), this.own.get(id)];
    if (!goer || !own) return;
    const bound = errand ? { ...own, ...errand } : own;
    if (errand) this.elsewhere.set(id, bound);
    else this.elsewhere.delete(id);
    this.goers = new Map([...this.goers, [id, rebound(goer, bound, this.now)]]);
  }

  /** Where somebody belongs, wherever they are sent for now; null for nobody known here. */
  ownPlaceOf(id: string): Placement | null {
    return this.own.get(id) ?? null;
  }

  /** Whether somebody is where they are bound now, and does what they are to do there. */
  isInPlace(id: string): boolean {
    const goer = this.goers.get(id);
    return goer !== undefined && !goer.waits && !goer.lent && this.now >= goer.rests;
  }

  /** Whether somebody is still to be sent where they are bound: nobody knows yet which way they will go. */
  isToBeSent(id: string): boolean {
    return this.goers.get(id)?.waits ?? false;
  }

  /** Has somebody be as is said here from now on, or not to be seen at all, instead of going about on their own. */
  lend(id: string, as: () => Stance | null): void {
    const goer = this.goers.get(id);
    if (goer) this.goers = new Map([...this.goers, [id, { ...goer, lent: as }]]);
  }

  /** Gives somebody back their own will: they are as they were left. They go from there to where they belong, or, if they `stay`, once they are to be elsewhere. */
  giveBack(id: string, stays = false): void {
    const goer = this.goers.get(id);
    if (!goer?.lent) return;
    this.goers = new Map([...this.goers, [id, { ...atRest(goer.bound), performer: new Performer(goer.lent() ?? inPlace(goer.bound), this.now), waits: goer.waits || !stays }]]);
  }

  /** Has somebody be where they belong at once. */
  putInPlace(id: string): void {
    const own = this.own.get(id);
    this.elsewhere.delete(id);
    if (own) this.goers = new Map([...this.goers, [id, atRest(own)]]);
  }

  /** Lets so many seconds pass. Those who are to go somewhere wait until all of them have their moves at hand, so that they can keep out of each other's way; then they are sent one by one, as working out a walk takes a while. */
  pass(seconds: number): void {
    this.now += seconds;
    const waiting = [...this.goers.values()].filter(({ waits, lent }) => waits && !lent);
    const isReady = waiting.map((goer) => this.paths.hasReady(goer.bound.id, this.movesOf(goer))).every(Boolean);
    if (this.isMeasuring(seconds) || !isReady) return;
    const leaving = [...this.goers.values()].filter(({ waits, setsOff, lent }) => !waits && !lent && this.now < setsOff).map(({ bound }) => bound.id);
    if (this.leaving.some((id) => !leaving.includes(id))) this.letsOthersGo.clear();
    this.leaving = leaving;
    const willing = waiting.filter(({ bound }) => !this.letsOthersGo.has(bound.id));
    if (willing.length === 0 && leaving.length > 0) return;
    const able = willing.length > 0 ? willing : waiting;
    // Whoever still moves can't wait for a way; and whoever stands where another is to go makes room first.
    const moves = able.find((goer) => isMoving(goer, this.now));
    if (moves || !this.sending) {
      const next = moves ?? able.find(({ bound }) => !waiting.some((other) => other.bound.id !== bound.id && !isYetToCome(other, this.now) && this.isInPlaceOf(other, bound))) ?? able[0];
      if (!next) return;
      this.sending = { goer: next, steps: this.sent(next, willing.length + leaving.length > 1) };
    }
    this.goOnSending(seconds);
  }

  /** Goes on looking for a way for whoever is sent off now: only so many are tried in one go, or the picture would stand still meanwhile. */
  private goOnSending(seconds: number): void {
    const { goer, steps } = this.sending ?? {};
    if (!goer || !steps) return;
    const { id } = goer.bound;
    // Whoever is bound elsewhere by now, or lent out, or gone, is thought of anew.
    if (!isSameErrand(goer, this.goers.get(id))) {
      this.sending = null;
      return;
    }
    for (let tries = triesIn(seconds); tries > 0; tries -= 1) {
      const { done, value: sent } = steps.next();
      if (!done) continue;
      this.sending = null;
      if (!sent) {
        this.letsOthersGo.add(id);
        return;
      }
      this.nextFrom = Math.max(this.now, this.nextFrom) + APART;
      this.letsOthersGo.delete(id);
      this.goers = new Map([...this.goers, [id, sent]]);
      return;
    }
  }

  /** Measures the rooms not known yet of those whose moves are at hand: only so many in one go. Says whether there may be more. */
  private isMeasuring(seconds: number): boolean {
    if (this.knownOf === this.goers) return false;
    for (let left = triesIn(seconds); left > 0; left -= 1) {
      const next = this.unknown().find(({ id, poses }) => this.paths.hasReady(id, poses.map(({ clip }) => clip)));
      if (!next) {
        if (this.unknown().length === 0) this.knownOf = this.goers;
        return false;
      }
      this.paths.rooms(next.id, next.poses);
    }
    return true;
  }

  /** Whose room isn't known yet, and in which poses: where they belong, and as they leave for there and go. */
  private unknown(): readonly { readonly id: string; readonly poses: readonly Pose[] }[] {
    return [...this.goers.values()].flatMap(({ bound: { id, doing }, performer, waits, lent }) => {
      const there = POSES[doing];
      const goes = waits && !lent;
      const shown = [there, ...(goes ? [performer.at(this.now).pose] : [])];
      const turnsOnTheSpot = goes && shown.some((pose) => isLow(pose) || isLying(pose));
      const all = [...shown.filter((pose) => !isLying(pose)).map((pose) => [byItself(pose)]), ...(goes ? [WALKS] : []), ...(turnsOnTheSpot ? [EMPTY_HANDED] : [])];
      return all.filter((poses) => this.paths.rooms.knows?.(id, poses) === false).map((poses) => ({ id, poses }));
    });
  }

  stanceOf(id: string): Stance | null {
    const goer = this.goers.get(id);
    return goer ? this.nowOf(goer) : null;
  }

  /** The beds put out, and those whose sleeper has yet to get up from them and come to their place. */
  get bedsOut(): readonly Standing[] {
    const left = [...this.goers.values()].filter(({ lent }) => !lent).flatMap((goer) => {
      const { x, z, turn, pose } = goer.performer.at(this.now);
      if (goer.waits && isLying(pose)) return [{ x, z, turn }];
      return goer.leaves && this.now < goer.rests ? [goer.leaves] : [];
    });
    return left.reduce((beds, bed) => (beds.some((other) => apart(other, bed) < SAME_PLACE) ? beds : [...beds, bed]), this.beds);
  }

  /** Whether somebody is on their way to their place, or has only just come to it. */
  isOnTheMove(id: string): boolean {
    const goer = this.goers.get(id);
    return goer !== undefined && (goer.lent !== null || this.now < goer.rests);
  }

  private nowOf(goer: Goer): Stance | null {
    if (goer.lent) return goer.lent();
    return isYetToCome(goer, this.now) ? null : goer.performer.at(this.now);
  }

  /** Everybody who can be seen. */
  private about(): readonly Goer[] {
    return [...this.goers.values()].filter((goer) => !isYetToCome(goer, this.now));
  }

  private movesOf({ bound, performer }: Goer): readonly string[] {
    const there = POSES[bound.doing];
    const isInBed = isLying(there) || isLying(performer.at(this.now).pose);
    return [...EVERYBODYS_MOVES, there.clip, ...(isInBed ? BED_MOVES : [])];
  }

  /** Has somebody go to their place, no sooner than `soonest` if they are still in another; one who walks already turns to it at once, and one who has yet to set off for another thinks no more of that. Null where they `mayWait` and would brush against somebody who is about to leave. */
  private *sent(goer: Goer, mayWait: boolean): Steps<Goer | null> {
    const { bound, performer } = goer;
    const isUnderWay = goer.setsOff < this.now && this.now < goer.arrives;
    const free = isUnderWay || this.now < goer.rises ? this.now : Math.max(this.now, this.now <= goer.setsOff ? goer.setsOff : performer.freeAt);
    const stance = performer.at(free);
    const place = inPlace(bound);
    if (!isUnderWay && !isLying(stance.pose) && !isLying(place.pose) && apart(stance, bound) < SAME_PLACE) {
      const getsUp = isLow(stance.pose) && !isLow(place.pose) ? [standsUp(stance, bound)] : [];
      return { ...goer, waits: false, rises: free, setsOff: free, arrives: free, leaves: null, rests: performer.from(free, ...getsUp, stays(place, 0)) + COMES_TO_REST };
    }
    const { id } = bound;
    const room = this.paths.rooms(id, WALKS);
    // Whoever has come in by a way keeps to it only until they are where they belong.
    const past = isUnderWay || isYetToCome(goer, this.now) ? (goer.comesBy?.past(stance, bound) ?? []) : [];
    const find = () => this.wayBetween(id, stance, place, past, isUnderWay, mayWait && !isUnderWay ? this.aboutToLeave(id) : []);
    let way = isMoving(goer, this.now) ? atOnce(find()) : yield* find();
    // Somebody else may have come to stand in it meanwhile.
    while (way && !isMoving(goer, this.now) && touchesOn(way.footings, room, this.takenBut(id)) > way.touches + HARDLY) way = yield* find();
    if (!way) return null;
    const { up, down, footings } = way;
    const rises = up.acts.reduce((sum, { lasts }) => sum + lasts, 0);
    const there = endOf(footings, down.by);
    const downThere = down.acts(there);
    // Until they are down there they stand beside it, where nobody is to come by.
    const stands = downThere.reduce((sum, { lasts }) => sum + lasts, 0);
    const turn = this.turns.after(Math.max(free, this.now, this.nextFrom), { id, rises, there: footings, stays: stands, back: [], rooms: { walking: room, there: room } });
    const setsOff = isUnderWay ? free : turn.setsOff;
    const walk = walks(footings);
    performer.from(isUnderWay ? free : turn.rises, ...up.acts, ...(isUnderWay ? [] : [stays(standing(up.by), 0)]));
    const settled = isLow(place.pose) || isLying(place.pose) ? place : { ...place, ...there };
    const rests = performer.thereafter(setsOff, walk, ...downThere, stays(settled, 0)) + COMES_TO_REST;
    return { ...goer, waits: false, rises: isUnderWay ? free : turn.rises, setsOff, arrives: setsOff + walk.lasts, rests, appears: isYetToCome(goer, this.now) ? setsOff : goer.appears, leaves: isLying(stance.pose) ? { x: stance.x, z: stance.z, turn: stance.turn } : null };
  }

  /** How somebody gets from where they are to their place, clear of everything or touching the least. Null where the likeliest way there touches anybody of those `leaving`, for whom they can wait: rather that than a long way round them. */
  private *wayBetween(id: string, from: Stance, place: Stance, past: readonly GroundPoint[], isUnderWay: boolean, leaving: readonly Room[]): Steps<WayThere | null> {
    const ways = this.waysTried(id, from, place, past, isUnderWay);
    let likeliest = ways.next().value;
    while (likeliest === null) {
      yield;
      likeliest = ways.next().value;
    }
    if (!likeliest || touchesOn(likeliest.footings, this.paths.rooms(id, WALKS), leaving) > 0) return null;
    return yield* bestOf(ways, likeliest);
  }

  /** Ways to get to one's feet, if one isn't yet, `past` these places to one's own, and down there, the likeliest first; null each time none has been found yet. */
  private *waysTried(id: string, from: Stance, place: Stance, past: readonly GroundPoint[], isUnderWay: boolean): Generator<WayThere | null, undefined> {
    const [room, taken] = [this.paths.rooms(id, WALKS), this.takenBut(id)];
    const turnsOnTheSpot = [...(isUnderWay ? [] : [from]), place].some(({ pose }) => isLow(pose) || isLying(pose));
    for (const shuffles of turnsOnTheSpot ? SHUFFLES : SHUFFLES.slice(0, 1)) {
      // Whoever has got up turns to where they go, and to where they sit down once they have come there.
      const toTurn = turnsOnTheSpot ? turning(this.paths.rooms(id, EMPTY_HANDED), shuffles) : room;
      const up = isUnderWay ? { by: from, acts: [] } : getsUpFrom(from, place, toTurn, taken);
      const down = goesDownTo(place, past.at(-1) ?? from, toTurn, taken);
      const goer = { id, room, rounds: this.paths.rounds ?? STROLL };
      for (const tried of stepsTried(this.paths.walker, goer, up.by, down.by, taken, { fences: this.paths.fences?.(), past })) yield tried && { up, down, ...tried };
    }
  }

  /** What somebody who takes so much room as they go has to go round: these things, beds, and everybody else in their place, whether or not they are back there yet. */
  inTheWayOf(id: string, room: Room, things: readonly Room[]): readonly Obstacle[] {
    return [...(this.paths.fences?.() ?? []), ...this.takenBut(id, things).flatMap((taken) => inTheWayOf(room, taken))];
  }

  /** The room that all takes that somebody has to go round: things, beds, everybody else in their place, and those who have yet to leave for theirs where they are now. */
  private takenBut(id: string, things = this.paths.things()): readonly Room[] {
    const others = [...this.goers.values()].filter(({ bound }) => bound.id !== id);
    return [
      ...things,
      ...this.bedsOut.map(bedRoom),
      ...others.flatMap(({ bound }) => this.roomIn(bound.id, inPlace(bound))),
      ...this.aboutToLeave(id),
    ];
  }

  /** The room that those others take now who have yet to leave for their place. */
  private aboutToLeave(id: string): readonly Room[] {
    const stillHere = this.about().filter(({ bound, waits, setsOff, lent }) => bound.id !== id && !lent && (waits || this.now < setsOff));
    return stillHere.flatMap(({ bound, performer }) => this.roomIn(bound.id, performer.at(this.now)));
  }

  /** The room somebody takes at each of so many looks from now on, and where. */
  private takesOf({ bound: { id }, performer }: Goer, looks: number): Takes {
    return Array.from({ length: looks }, (_, look) => {
      const { pose, ...at } = performer.at(this.now + look / LOOKS);
      return taking(pose.over ? this.paths.rooms(id, WALKS) : this.roomOf(id, pose))(placed(at));
    });
  }

  /** The room somebody takes who does this here, however they move as they do; none of their own in a bed. */
  private roomIn(id: string, stance: Stance): readonly Room[] {
    return isLying(stance.pose) ? [] : [roomThere(this.roomOf(id, stance.pose), stance)];
  }

  private roomOf(id: string, pose: Pose): Room {
    return this.paths.rooms(id, [byItself(pose)]);
  }

  /** Whether somebody stands where this one is to be. */
  private isInPlaceOf({ bound: { id }, performer }: Goer, place: Placement): boolean {
    const there = this.roomIn(place.id, inPlace(place));
    return this.roomIn(id, performer.at(this.now)).some((room) => there.some((other) => between(room, other) < 0));
  }

  /** Where somebody new waits to come in: in nobody's way. */
  private entranceFor(id: string, comesIn: GroundPoint): Standing {
    const places = Array.from({ length: COMING_IN.rows * COMING_IN.perRow }, (_, index) => {
      const off = index % COMING_IN.perRow;
      return { x: comesIn.x + (off % 2 === 0 ? -1 : 1) * Math.ceil(off / 2) * COMING_IN.apart, z: comesIn.z - Math.floor(index / COMING_IN.perRow) * COMING_IN.apart, turn: HEADING_IN };
    });
    return firstFree(places, this.paths.rooms(id, STANDS), this.takenBut(id))?.place ?? { ...comesIn, turn: HEADING_IN };
  }
}

/** Where somebody stands once they have got to their feet, and how they do that; their steps from there; and how they go down where those end. */
interface WayThere extends Tried {
  readonly up: ReturnType<typeof getsUpFrom>;
  readonly down: ReturnType<typeof goesDownTo>;
}

/** How somebody gets to their feet from whatever they do, and where they stand then: clear of everything, out of a bed on the side with more room. */
function getsUpFrom(stance: Stance, bound: GroundPoint, room: Room, taken: readonly Room[]): { readonly by: Standing; readonly acts: readonly Act[] } {
  if (isLying(stance.pose)) {
    const { side, place } = roomierSide(stance, bound, room, taken);
    return { by: place, acts: getsOutOf(stance, side, place, stance.pose.raised) };
  }
  if (!isLow(stance.pose)) return { by: stance, acts: [] };
  const { place } = standsBy(stance, room, taken);
  return { by: place, acts: [standsUp(stance, place)] };
}

/** Where somebody walks to who is bound for a place, and what they do from where that walk ends. */
function goesDownTo(place: Stance, from: GroundPoint, room: Room, taken: readonly Room[]): { readonly by: Standing; readonly acts: (there: Standing) => readonly Act[] } {
  if (isLying(place.pose)) {
    const side = roomierSide(place, from, room, taken);
    return { by: side.place, acts: (there) => getsInto(place, side.side, there) };
  }
  return isLow(place.pose) ? { by: standsBy(place, room, taken).place, acts: (there) => [goesDown(there, place)] } : { by: place, acts: () => [] };
}

/** On which side of a bed one gets in or out: where there is more room, or, with room enough on both, where one needn't step far aside, and the one nearer to where one comes from or goes to. */
function roomierSide(bed: Standing, other: GroundPoint, room: Room, taken: readonly Room[]): { readonly side: Side; readonly place: Standing } {
  const sides = SIDES.map((side) => {
    const edge = besideBed(bed, side);
    const by = standsBy(edge, room, taken);
    return { side, ...by, far: apart(by.place, other) + STEPS_ASIDE * apart(by.place, edge) };
  });
  return sides.toSorted((one, two) => Math.min(two.free, FREE) - Math.min(one.free, FREE) || one.far - two.far)[0] as (typeof sides)[number];
}
