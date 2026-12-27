import type { Steps } from "../../battle/babylon/bitByBit";
import { between, turning } from "../../battle/room/room";
import type { Room } from "../../battle/room/room";
import type { Arrangement, Placement } from "../road/arrangeBand";
import type { Ladder } from "../road/gathering";
import type { GroundPoint, Standing } from "../road/ground";
import { besideOf } from "../road/ground";
import { movesIn, POSES } from "../road/poses";
import type { Pose } from "../road/poses";
import { bestOf, HARDLY, stepsTried, touchedOn, touchesOn } from "./clearSteps";
import type { Tried } from "./clearSteps";
import { bedRoom } from "./inTheWay";
import type { Act, Stance } from "./performer";
import { Performer } from "./performer";
import type { Climber } from "./ladders";
import { beforeLadder, climbsDown, climbsTo, LADDER_MOVES, upOn } from "./ladders";
import { firstFree, standsBy } from "./placesRound";
import type { FreePlace } from "./placesRound";
import type { Gait, Rooms } from "./rooms";
import { FREE, inTheWayOf, placed, roomThere, STANDS, STROLL, TURNS, walksWith } from "./rooms";
import type { Takes, Track } from "./takingTurns";
import { APART, HERE, LOOKS, taking, Turns } from "./takingTurns";
import { BED_MOVES, besideBed, getsInto, getsOutOf, goesDown, isLow, isLying, SIDES, standsUp } from "./upAndDown";
import type { Side } from "./upAndDown";
import { backwards, endOf, HANDS_COME_DOWN, standing, stays, STEPS_BACK, stepsUp, walks } from "./walking";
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
  /** The room that all takes that stands on the loft this ladder leads up to, by its height over the floor there. */
  onLoft?(ladder: Ladder): readonly Room[];
  /** How many rounds of steps whoever goes somewhere takes a second; a stroll unless told otherwise. */
  readonly rounds?: number;
}

/** A way that whoever goes along it keeps to, such as a road. */
export interface Kept {
  readonly start: Standing;
  /** The places to pass on it from where somebody is, as far as where they leave it for where they are bound. */
  readonly past: (from: GroundPoint, bound: GroundPoint) => readonly GroundPoint[];
}

/** What somebody is to do elsewhere, and where; or how they are to go there and stand there then, on the very spot, whatever else is near it. */
export type Errand = Pick<Placement, "x" | "z" | "turn" | "doing" | "up"> & { readonly goes?: Gait };
/** Where somebody is to be, and how they are to go there. */
type Bound = Placement & Pick<Errand, "goes">;

/** So many ways to somebody's place are tried in a second, and before that as many rooms are measured: each takes a few ms, so that is about one for every picture. */
const TRIES_A_SECOND = 60;
/** After so many ways tried in vain from or to one more spot beside the likeliest, the next is tried: there are ten of them, and others wait to be sent meanwhile. */
const ELSEWHERE_IN_VAIN = 5;
const triesIn = (seconds: number): number => Math.max(1, Math.round(seconds * TRIES_A_SECOND));
/** Those who come in together wait for their turn in rows of so many before where one comes in, so far apart, in metres. */
const COMING_IN = { perRow: 5, rows: 6, apart: 1.3 } as const;
const HEADING_IN = 180;
/** Whoever turns on the spot has what they hold over whatever is low, and their feet come so far out of where they stand, in metres: hardly, or further, if they walk into something from there otherwise. */
const EMPTY_HANDED: readonly Pose[] = STANDS.map((pose) => ({ ...pose, holds: false }));
const SHUFFLES = [0.05, 0.25, 0.4] as const;
/** Whoever makes way for others is this many steps of `standsBy` from their place at most: about 6 m. */
const STEPS_OUT_OF_THE_WAY = 75;
/** Each metre that somebody has to step aside from a bed's edge, as round whoever kneels there, is as bad as a way so many metres longer. */
const STEPS_ASIDE = 8;
/** What somebody brushes so near to where they get up or go down may be clear from another side of there, in metres. */
const NEAR_AN_END = 3;
/** Places nearer to each other than this are one, in metres. */
export const SAME_PLACE = 0.2;
/** Whoever is called elsewhere, or cut off, while they walk goes on as they were for so long, in seconds, while a way is looked for from where they will be then: worked out all at once, one from the gate of Hell to a bed would stop the picture. */
const WALKS_ON = 0.5;
/** Whoever has come to their place is counted as on the move for this much longer, in seconds: until their last move has flowed into what they do there. */
const COMES_TO_REST = 0.5;
/** Whoever's place somebody else stands in waits so long for them to leave it, in seconds: they may be waiting for them in turn. */
const PATIENCE = 60;
/** Where a room is put down that is said by where it lies in the camp. */
const EVERYBODYS_MOVES: readonly string[] = [STROLL.stands.clip, STROLL.walk];

/** Somebody in the camp: where they belong, and how they get there. */
interface Goer {
  readonly bound: Bound;
  readonly performer: Performer;
  /** Whether they still have to be sent there, and whether something has come to stand in the way they go meanwhile. */
  readonly waits: boolean;
  readonly isCutOff: boolean;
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

/** Somebody who is being sent off, and the looking for their way: how they go about then, null where they let others go first, or "again" where something has come to stand in it meanwhile. */
interface Sending {
  readonly goer: Goer;
  readonly steps: Steps<Goer | null | "again">;
  /** Where they walk already: when they turn off to the new way, so that it must be found before. */
  readonly by: number | null;
}

/** A pose without what is laid over it. */
const byItself = ({ clip, holds, bears, raised }: Pose): Pose => ({ clip, holds, ...(bears && { bears }), raised });

/** How somebody is who is where they belong. */
export const inPlace = (at: Bound): Stance => (at.up ? upOn(at.up, at, poseIn(at)) : standing(at, poseIn(at)));
/** Somebody who is to be there instead of where they were to be. */
function instead(own: Placement, errand: Errand): Bound {
  const { up: _up, ...who } = own;
  return { ...who, ...errand };
}
/** Whoever is on a ladder or up on its loft, as they stand before it: nobody else is to come by there meanwhile. */
const atItsFoot = (stance: Stance): Stance => (stance.loft ? standing(beforeLadder(stance.loft)) : stance);
const poseIn = ({ doing, goes }: Pick<Bound, "doing" | "goes">): Pose => goes?.stands ?? POSES[doing];
const atRest = (bound: Bound): Goer => ({ bound, performer: new Performer(inPlace(bound)), waits: false, isCutOff: false, rises: -Infinity, setsOff: -Infinity, arrives: -Infinity, rests: -Infinity, leaves: null, comesBy: null, appears: -Infinity, lent: null });
const isAlike = (one: Bound, other: Bound): boolean => one.x === other.x && one.z === other.z && one.turn === other.turn && one.doing === other.doing && one.goes === other.goes;

/** Whether one of these beds is this one. */
const isAmong = (beds: readonly Standing[], bed: Standing): boolean => beds.some((other) => apart(other, bed) < SAME_PLACE);

/** Whether somebody goes somewhere now, or is about to: they do something else at every moment. */
const isMoving = ({ arrives }: Goer, now: number): boolean => now < arrives;

/** Whether somebody walks somewhere now. */
const isUnderWay = ({ setsOff, arrives }: Goer, now: number): boolean => setsOff < now && now < arrives;

/** Whether somebody comes to where they were going before they could turn off to anywhere else. */
const isNearlyThere = (goer: Goer, now: number): boolean => isUnderWay(goer, now) && goer.arrives <= now + WALKS_ON;

/** Whether somebody who was to go somewhere still is to go there, on their own. */
const isSameErrand = (goer: Goer, now: Goer | undefined): boolean => now !== undefined && now.waits && !now.lent && now.performer === goer.performer && isAlike(now.bound, goer.bound);

/** Whether nobody can see somebody yet, as they have still to come into the camp. */
const isYetToCome = ({ appears }: Goer, now: number): boolean => now < appears;

/** Somebody who is to be sent off anew: they come into the camp only then, if they haven't yet. */
const toBeSent = (goer: Goer, now: number): Goer => ({ ...goer, waits: true, appears: isYetToCome(goer, now) ? Infinity : goer.appears });

/** Somebody who is to be here from now on. */
const rebound = (goer: Goer, bound: Bound, now: number): Goer => ({ ...(isAlike(goer.bound, bound) ? goer : toBeSent(goer, now)), bound });

/**
 * Everybody in the camp as they are, moment by moment. Whoever is given another place gets to their feet, walks there round
 * what stands or lies in the way, and only then does what is done there. It draws nothing.
 */
export class Goings {
  private readonly paths: Paths;
  /** How everybody goes about who isn't told otherwise. */
  private readonly usual: Gait;
  private readonly turns = new Turns();
  private goers: ReadonlyMap<string, Goer> = new Map();
  /** The same, once it is known how much room all of them take. */
  private knownOf: ReadonlyMap<string, Goer> | null = null;
  /** Where everybody belongs, and who is sent elsewhere for now. */
  private own: ReadonlyMap<string, Placement> = new Map();
  private readonly elsewhere = new Map<string, Bound>();
  private beds: readonly Standing[] = [];
  /** Those of the beds that somebody still is in the way of, so that they can't be put out yet. */
  private bedsToCome: readonly Standing[] = [];
  private now = 0;
  /** When the next one may set off at the soonest: people don't all get up at once. */
  private nextFrom = 0;
  /** Who would brush against somebody about to leave, and so lets them go first; and who that may be. */
  private readonly letsOthersGo = new Set<string>();
  private leaving: readonly string[] = [];
  /** Since when nobody could be sent, as somebody stands in the place of each. */
  private stuckSince = Infinity;
  /** Who is being sent off, and the looking for their way there. */
  private sending: Sending | null = null;
  /** How many seconds passed when last some did: about as many will the next time. */
  private lately = 0;

  constructor(paths: Paths) {
    this.paths = paths;
    this.usual = { ...STROLL, rounds: paths.rounds ?? STROLL.rounds };
  }

  /** Everybody is to be in these places from now on. They go there on foot, whoever is new from where one comes into the camp; with no such place, everybody is where they belong at once. */
  settle({ fighters, villagers, beds }: Arrangement, comesIn: GroundPoint | null): void {
    const before = this.goers;
    const added = beds.filter((bed) => !isAmong(this.bedsThere, bed));
    this.beds = beds;
    this.bedsToCome = comesIn ? beds.filter((bed) => isAmong(added, bed) || isAmong(this.bedsToCome, bed)) : [];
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
    const ways = this.about().filter((goer) => !goer.lent && isMoving(goer, this.now)).map((goer) => this.wayAhead(goer));
    for (const bound of all) if (!this.goers.has(bound.id)) this.goers = new Map([...this.goers, [bound.id, { ...atRest(bound), performer: new Performer(standing(this.entranceFor(bound.id, comesIn, ways))), waits: true }]]);
    for (const bed of added) this.standsInTheWay(bedRoom(bed));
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

  /** Where everybody is now who goes somewhere on their own feet, or is about to. */
  get walkers(): readonly GroundPoint[] {
    return this.about().filter((goer) => !goer.lent && isMoving(goer, this.now)).map((goer) => goer.performer.at(this.now));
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
    this.goers = new Map([...this.goers].map(([id, goer]) => [id, !goer.waits && this.comesBy(goer, room) ? { ...toBeSent(goer, this.now), isCutOff: true } : goer]));
  }

  /** Sends somebody to do something elsewhere, on foot, until they are sent back to where they belong with null. */
  send(id: string, errand: Errand | null): void {
    const [goer, own] = [this.goers.get(id), this.own.get(id)];
    if (!goer || !own) return;
    const bound = errand ? instead(own, errand) : own;
    if (errand) this.elsewhere.set(id, bound);
    else this.elsewhere.delete(id);
    this.goers = new Map([...this.goers, [id, rebound(goer, bound, this.now)]]);
  }

  /** Has somebody belong in another place from now on. They go there, or, while they are sent elsewhere, once they are sent back. */
  moveOn(id: string, stop: Errand): void {
    const [goer, own] = [this.goers.get(id), this.own.get(id)];
    if (!goer || !own) return;
    const bound = instead(own, stop);
    this.own = new Map([...this.own, [id, bound]]);
    if (!this.elsewhere.has(id)) this.goers = new Map([...this.goers, [id, rebound(goer, bound, this.now)]]);
  }

  /** Has somebody be elsewhere at once, as if they had been sent there before, until they are sent back. */
  waitAt(id: string, errand: Errand): void {
    const own = this.own.get(id);
    if (!own) return;
    const bound = instead(own, errand);
    this.elsewhere.set(id, bound);
    this.goers = new Map([...this.goers, [id, atRest(bound)]]);
  }

  /** Where somebody belongs, wherever they are sent for now; null for nobody known here. */
  ownPlaceOf(id: string): Placement | null {
    return this.own.get(id) ?? null;
  }

  /** The nearest place to where somebody belongs where they stand in nobody's way, nor in any of these `ways` that others are to go by. */
  asideFrom(id: string, ways: readonly Room[]): Standing | null {
    const own = this.own.get(id);
    return own ? standsBy({ x: own.x, z: own.z, turn: own.turn }, this.paths.rooms(id, STANDS), [...this.takenBut(id), ...ways], STEPS_OUT_OF_THE_WAY).place : null;
  }

  /** Whether somebody is where they are bound now, and does what they are to do there. */
  isInPlace(id: string): boolean {
    const goer = this.goers.get(id);
    return goer !== undefined && !goer.waits && !goer.lent && this.now >= goer.rests;
  }

  /** Whether somebody has been sent elsewhere than where they belong, or is lent out. */
  isCalledAway(id: string): boolean {
    return this.elsewhere.has(id) || (this.goers.get(id)?.lent ?? null) !== null;
  }

  /** Whether anybody is still up a ladder no further from here than this, in metres. */
  isAnybodyUp(by: GroundPoint, reach: number): boolean {
    return [...this.goers.values()].some((goer) => {
      const loft = this.nowOf(goer)?.loft;
      return loft !== undefined && apart(loft, by) < reach;
    });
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
    this.lately = seconds;
    this.bedsToCome = this.bedsToCome.filter((bed) => this.isInTheWayOf(bed));
    const waiting = [...this.goers.values()].filter(({ waits, lent }) => waits && !lent);
    const isReady = waiting.map((goer) => this.paths.hasReady(goer.bound.id, this.movesOf(goer))).every(Boolean);
    if (this.isMeasuring(seconds) || !isReady) return;
    const leaving = [...this.goers.values()].filter(({ waits, setsOff, lent }) => !waits && !lent && this.now < setsOff).map(({ bound }) => bound.id);
    if (this.leaving.some((id) => !leaving.includes(id))) this.letsOthersGo.clear();
    this.leaving = leaving;
    const willing = waiting.filter(({ bound }) => !this.letsOthersGo.has(bound.id));
    if (willing.length === 0 && leaving.length > 0) return;
    // Whoever still moves can't wait for a way, but goes on to where they were going until their new place and the way there are free; whoever is nearly there gets there first.
    const moves = (willing.length > 0 ? willing : waiting.filter((goer) => !isUnderWay(goer, this.now))).find((goer) => isMoving(goer, this.now) && !isNearlyThere(goer, this.now) && !this.isTaken(goer));
    if (moves && !isUnderWay(moves, this.now)) this.callBack(moves);
    else if (moves && (this.sending?.by ?? null) === null) this.sending = { goer: moves, steps: this.sent(moves, false), by: this.now + WALKS_ON };
    this.sending ??= this.nextOf(waiting.filter((goer) => !isMoving(goer, this.now)), willing, leaving.length > 0);
    this.goOnSending(seconds);
  }

  /** Has somebody who has yet to set off for another place think no more of that: they stay where they are, on their feet if they are getting up already. */
  private callBack(goer: Goer): void {
    goer.performer.from(this.now < goer.rises ? this.now : goer.setsOff);
    this.goers = new Map([...this.goers, [goer.bound.id, { ...goer, rises: -Infinity, setsOff: -Infinity, arrives: -Infinity }]]);
  }

  /**
   * Who of those waiting to go somewhere is sent next: nobody goes to a place that somebody still stands in. Of those
   * `willing` first, then of those who let others go before them. Where each stands in the place of another, one steps
   * aside; where whoever stands there doesn't leave for a long while, they go all the same. Null while all wait for somebody to leave.
   */
  private nextOf(waiting: readonly Goer[], willing: readonly Goer[], areOthersLeaving: boolean): Sending | null {
    const free = waiting.filter((goer) => !this.isTaken(goer));
    const next = free.find((goer) => willing.includes(goer)) ?? (areOthersLeaving ? undefined : free[0]);
    if (next || waiting.length === 0 || areOthersLeaving) this.stuckSince = Infinity;
    if (next) return { goer: next, steps: this.sent(next, willing.includes(next) && (willing.length > 1 || areOthersLeaving)), by: null };
    if (waiting.length === 0 || areOthersLeaving) return null;
    this.stuckSince = Math.min(this.stuckSince, this.now);
    const [longest] = waiting;
    if (longest && this.now - this.stuckSince > PATIENCE) return { goer: longest, steps: this.sent(longest, false), by: null };
    const inTurn = waiting.find((goer) => !isYetToCome(goer, this.now) && !this.isTaken(goer, waiting));
    return inTurn ? this.steppingAside(inTurn) : null;
  }

  /** Has somebody make room for whoever is to stand where they do, and wait there for their own place to be free; null where there is no room to. */
  private steppingAside(goer: Goer): Sending | null {
    const { id } = goer.bound;
    const { place, free } = standsBy(goer.performer.at(this.now), this.paths.rooms(id, STANDS), this.takenBut(id));
    if (free < FREE) return null;
    const aside = this.sent({ ...goer, bound: { ...goer.bound, ...place, doing: "stand" } }, false);
    return {
      goer,
      steps: (function*() {
        const gone = yield* aside;
        return gone === null || gone === "again" ? gone : { ...gone, bound: goer.bound, waits: true };
      })(),
      by: null,
    };
  }

  /** Whether somebody but these still stands where this one is to be. */
  private isTaken({ bound }: Goer, but: readonly Goer[] = []): boolean {
    const isStillThere = ({ waits, setsOff, lent }: Goer) => waits || lent !== null || this.now < setsOff;
    return [...this.goers.values()].some((other) => other.bound.id !== bound.id && !but.includes(other) && isStillThere(other) && this.isInPlaceOf(other, bound));
  }

  /** Goes on looking for a way for whoever is sent off now: only so many are tried in one go, or the picture would stand still meanwhile. */
  private goOnSending(seconds: number): void {
    if (!this.sending) return;
    const { goer, steps, by } = this.sending;
    const { id } = goer.bound;
    // Whoever is bound elsewhere by now, or lent out, or gone, is thought of anew, and so is whoever has walked on past where their new way was to begin.
    if (!isSameErrand(goer, this.goers.get(id)) || (by !== null && by < this.now)) {
      this.sending = null;
      return;
    }
    for (let tries = triesIn(seconds); tries > 0 || this.isDue(by); tries -= 1) {
      const { done, value: sent } = steps.next();
      if (!done) continue;
      this.sending = null;
      if (sent === "again") return;
      if (!sent) {
        this.letsOthersGo.add(id);
        return;
      }
      this.nextFrom = Math.max(this.now, this.nextFrom) + APART;
      this.letsOthersGo.delete(id);
      this.goers = new Map([...this.goers, [id, sent]]);
      if (this.elsewhere.has(id)) this.elsewhere.set(id, sent.bound);
      return;
    }
  }

  /** Whether a way has to be found now that is to begin by then, as the next picture may show whoever goes it past there; the best found so far will do. */
  private isDue(by: number | null): boolean {
    return by !== null && this.now + this.lately >= by;
  }

  /** Measures the rooms not known yet of those whose moves are at hand: only so many in one go. Says whether there may be more. */
  private isMeasuring(seconds: number): boolean {
    if (this.knownOf === this.goers) return false;
    for (let left = triesIn(seconds); left > 0; left -= 1) {
      const next = this.unknown().find(({ id, poses }) => this.paths.hasReady(id, poses.flatMap(movesIn)));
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
    return [...this.goers.values()].flatMap(({ bound, performer, waits, lent }) => {
      const { id } = bound;
      const goes = waits && !lent;
      const shown = [inPlace(bound), ...(goes ? [performer.at(this.now)] : [])].map((stance) => atItsFoot(stance).pose);
      const climbs = goes && (bound.up ?? performer.at(this.now).loft) !== undefined;
      const isEmptyHanded = goes && shown.some((pose) => isLow(pose) || isLying(pose) || !pose.holds);
      const all = [...shown.filter((pose) => !isLying(pose)).map((pose) => [byItself(pose)]), ...(goes ? [this.walksOf(bound)] : []), ...(isEmptyHanded ? [EMPTY_HANDED] : []), ...(climbs ? [TURNS] : [])];
      return all.filter((poses) => this.paths.rooms.knows?.(id, poses) === false).map((poses) => ({ id, poses }));
    });
  }

  stanceOf(id: string): Stance | null {
    const goer = this.goers.get(id);
    return goer ? this.nowOf(goer) : null;
  }

  /** The beds put out: those people are to lie in, but for one that somebody is still in the way of, and those whose sleeper has yet to get up from them and come to their place. */
  get bedsOut(): readonly Standing[] {
    return this.bedsThere.filter((bed) => !isAmong(this.bedsToCome, bed));
  }

  /** The same with those that are still to come: nobody is sent through them. */
  private get bedsThere(): readonly Standing[] {
    const left = [...this.goers.values()].flatMap((goer) => this.bedsLeftBy(goer));
    return left.reduce((beds, bed) => (isAmong(beds, bed) ? beds : [...beds, bed]), this.beds);
  }

  /** The beds somebody has yet to get up from, or has got up from to go to their place. */
  private bedsLeftBy(goer: Goer): readonly Standing[] {
    if (goer.lent) return [];
    const lies = goer.waits ? this.untilTheyLeave(goer).filter(({ pose }) => isLying(pose)).map(({ x, z, turn }) => ({ x, z, turn })) : [];
    return goer.leaves && this.now < goer.rests ? [...lies, goer.leaves] : lies;
  }

  /** Whether anybody is where a bed is to be put out who doesn't belong there, or is still to come by there, carried or before they turn off to another way: those who bring it do, and whoever sits down on it. */
  private isInTheWayOf(bed: Standing): boolean {
    const room = bedRoom(bed);
    const isThere = ({ bound, performer }: Goer) => this.roomIn(bound.id, performer.at(this.now)).some((taken) => between(taken, room) < 0);
    return this.turns.isToBePassed(room, this.now) || this.about().some((goer) => !goer.lent && (goer.waits || isMoving(goer, this.now)) && (isThere(goer) || (goer.waits && this.comesBy(goer, room))));
  }

  /** Whether somebody who walks now comes too near to whatever takes this room, on the way they go. */
  private comesBy(goer: Goer, room: Room): boolean {
    const there = taking(room)(HERE);
    return !goer.lent && isMoving(goer, this.now) && this.wayAhead(goer).some((at) => at.meets(there));
  }

  /** The room that somebody on the move takes from now on until they come to their place, and where. */
  private wayAhead(goer: Goer): Takes {
    return this.takesOf(goer, Math.ceil((goer.arrives - this.now) * LOOKS));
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
    const [there, now] = [inPlace(bound), performer.at(this.now)];
    const isInBed = isLying(there.pose) || isLying(now.pose);
    return [...EVERYBODYS_MOVES, this.gaitOf(bound).walk, there.pose.clip, ...(isInBed ? BED_MOVES : []), ...(there.loft || now.loft ? LADDER_MOVES : [])];
  }

  /** How somebody goes where they are bound, and what they show on their way there. */
  private gaitOf({ goes }: Bound): Gait {
    return goes ?? this.usual;
  }
  private walksOf(bound: Bound): readonly Pose[] {
    return walksWith(this.gaitOf(bound));
  }

  /** Has somebody go to their place, once they are done with what they are at; one who walks already turns to it a little further on. Null where they `mayWait` and would brush against somebody who is about to leave, or would meet somebody halfway; "again" where somebody who walks has to be thought of anew. */
  private *sent(goer: Goer, mayWait: boolean): Steps<Goer | null | "again"> {
    const { performer } = goer;
    const bound = this.withRoom(goer.bound);
    const isWalking = isUnderWay(goer, this.now);
    const free = isWalking ? this.now + WALKS_ON : Math.max(this.now, performer.freeAt);
    const stance = performer.at(free);
    const place = inPlace(bound);
    if (!isWalking && !isLying(stance.pose) && !isLying(place.pose) && isOnOneFloor(stance, place) && apart(stance, bound) < SAME_PLACE) {
      const getsUp = isLow(stance.pose) && !isLow(place.pose) ? [standsUp(stance, bound)] : [];
      return { ...goer, bound, waits: false, isCutOff: false, rises: free, setsOff: free, arrives: free, leaves: null, rests: performer.from(free, ...getsUp, stays(place, 0)) + COMES_TO_REST };
    }
    const { id } = bound;
    const room = this.paths.rooms(id, this.walksOf(bound));
    // Whoever has come in by a way keeps to it only until they are where they belong.
    const past = isWalking || isYetToCome(goer, this.now) ? (goer.comesBy?.past(stance, bound) ?? []) : [];
    const climber = (): Climber => ({ walker: this.paths.walker, id, room: this.paths.rooms(id, TURNS), onLoft: (ladder) => this.paths.onLoft?.(ladder) ?? [] });
    const comesDown = stance.loft ? yield* climbsDown(climber(), stance.loft, stance) : [];
    const goesUp = place.loft ? yield* climbsTo(climber(), place.loft, place) : [];
    const find = () => this.wayBetween(goer, atItsFoot(stance), atItsFoot(place), past, isWalking ? free : null, mayWait ? this.aboutToLeave(id) : []);
    let way = yield* find();
    // Somebody else may have come to stand in it meanwhile.
    while (way && touchesOn(way.footings, room, this.metBy(goer), way.since, this.paths.fences?.()) > way.touches + HARDLY) {
      if (isWalking) return "again";
      way = yield* find();
    }
    if (!way) return null;
    const { up, down, footings } = way;
    const upThere = [...comesDown, ...up.acts];
    const rises = upThere.reduce((sum, { lasts }) => sum + lasts, 0);
    const there = endOf(footings, down.by);
    const downThere = [...down.acts(there), ...goesUp];
    // Until they are down there they stand beside it, where nobody is to come by.
    const stands = downThere.reduce((sum, { lasts }) => sum + lasts, 0);
    const trip = { id, rises, there: footings, stays: stands, back: [], rooms: { walking: room, there: room }, ...(isLying(place.pose) && { bed: bedRoom(bound) }) };
    if (isWalking && !goer.isCutOff && !this.turns.isClearFor(free, trip)) return null;
    const turn = isWalking ? this.turns.goesOn(free, trip) : this.turns.after(Math.max(free, this.now, this.nextFrom), trip);
    const { setsOff } = turn;
    const walk = walks(footings, this.gaitOf(bound));
    performer.from(turn.rises, ...upThere, ...(isWalking ? [] : [stays(standing(up.by), 0)]));
    const settled = isLow(place.pose) || isLying(place.pose) || place.loft ? place : { ...place, ...there };
    const rests = performer.thereafter(setsOff, walk, ...downThere, stays(settled, 0)) + COMES_TO_REST;
    // Whoever walks already has set off long ago, though they turn off only then.
    const began = isWalking ? { rises: goer.rises, setsOff: goer.setsOff } : turn;
    return { ...goer, bound, waits: false, isCutOff: false, ...began, arrives: setsOff + walk.lasts, rests, appears: isYetToCome(goer, this.now) ? setsOff : goer.appears, leaves: isLying(stance.pose) ? { x: stance.x, z: stance.z, turn: stance.turn } : null };
  }

  /** The place somebody is sent to, or the nearest to it where they are in nothing: whoever sends them needn't know what else stands there. Where people belong is arranged so already. */
  private withRoom(bound: Bound): Bound {
    const there = inPlace(bound);
    if (!this.elsewhere.has(bound.id) || bound.goes || isLying(there.pose) || there.loft) return bound;
    return { ...bound, ...standsBy(bound, this.roomOf(bound.id, there.pose), this.staysBut(bound.id)).place };
  }

  /** How somebody gets from where they are to their place, clear of everything or touching the least. Null where the likeliest way there touches anybody of those `leaving`, for whom they can wait: rather that than a long way round them. `by`: when whoever walks already is to go it; null for anybody else. */
  private *wayBetween(goer: Goer, from: Stance, place: Stance, past: readonly GroundPoint[], by: number | null, leaving: readonly Room[]): Steps<WayThere | null> {
    const { id } = goer.bound;
    const [room, taken] = [this.paths.rooms(id, this.walksOf(goer.bound)), this.metBy(goer)];
    let best: WayThere | null = null;
    let touched: readonly GroundPoint[] = [];
    for (const ends of this.endsTried(goer.bound, from, place, past, by !== null)) {
      if (best && !mayHelp(ends, best, touched)) continue;
      const ways = this.waysTried(goer, ends, past);
      if (!best) {
        let likeliest = ways.next().value;
        while (likeliest === null) {
          yield;
          likeliest = ways.next().value;
        }
        if (!likeliest || touchesOn(likeliest.footings, room, leaving) > 0) return null;
        best = likeliest;
      }
      best = yield* bestOf(ways, best, () => this.isDue(by), touched.length > 0 ? ELSEWHERE_IN_VAIN : undefined);
      if (!best || best.touches <= HARDLY || this.isDue(by)) break;
      touched = touchedOn(best.footings, room, taken, best.since, this.paths.fences?.()).map(({ at }) => at);
      yield;
    }
    return best;
  }

  /** Where somebody may get to their feet, if they aren't on them yet, and where they may go down in their place, the likeliest first: there may be room to stand on a side of a bed, but no way out from there. */
  private endsTried(bound: Bound, from: Stance, place: Stance, past: readonly GroundPoint[], isUnderWay: boolean): readonly Ends[] {
    const { id } = bound;
    const [room, taken, fences] = [this.paths.rooms(id, this.walksOf(bound)), this.takenBut(id), this.paths.fences?.()];
    const turnsOnTheSpot = [...(isUnderWay ? [] : [from]), place].some(({ pose }) => isLow(pose) || isLying(pose));
    // Whoever has got up turns to where they go, and to where they sit down once they have come there.
    const toTurn = turnsOnTheSpot ? SHUFFLES.map((shuffles) => turning(this.paths.rooms(id, EMPTY_HANDED), shuffles)) : [room];
    const ups = isUnderWay || past.length > 0 ? [{ by: from, acts: [] }] : toTurn.flatMap((turns) => getsUpFrom(from, place, turns, taken, this.gaitOf(bound), fences));
    const downs = toTurn.flatMap((turns) => goesDownTo(place, past.at(-1) ?? from, turns, taken, fences));
    const isFirst = <T>(isAlike: (one: T, other: T) => boolean) => (one: T, index: number, all: readonly T[]) => all.findIndex((other) => isAlike(other, one)) === index;
    return downs.filter(isFirst(isSameEnd)).flatMap((down) => ups.filter(isFirst(isSameStart)).map((up) => ({ up, down })));
  }

  /** Ways from where somebody has got to their feet, `past` these places, to where they go down, the likeliest first; null each time none has been found yet. */
  private *waysTried(goes: Goer, ends: Ends, past: readonly GroundPoint[]): Generator<WayThere | null, undefined> {
    const { id } = goes.bound;
    const { walker } = this.paths;
    const gait = this.gaitOf(goes.bound);
    const goer = { id, room: this.paths.rooms(id, this.walksOf(goes.bound)), gait };
    const { up, down } = ends;
    const first = up.stepsBack ? backwards(walker, id, up.by, up.stepsBack, gait) : [];
    // Those steps were work enough for one picture.
    if (up.stepsBack) yield null;
    const last = (from: Standing) => (down.stepsUpTo ? stepsUp(walker, id, from, down.stepsUpTo, gait) : []);
    for (const tried of stepsTried(walker, goer, up.by, down.by, this.metBy(goes), { fences: this.paths.fences?.(), past, first, last })) yield tried && { ...ends, ...tried };
  }

  /** What somebody who takes so much room as they go has to go round: these things, beds, and everybody else in their place, whether or not they are back there yet. */
  inTheWayOf(id: string, room: Room, things: readonly Room[]): readonly Obstacle[] {
    return [...(this.paths.fences?.() ?? []), ...this.takenBut(id, things).flatMap((taken) => inTheWayOf(room, taken))];
  }

  /** The room that all takes that somebody has to go round: whatever is to stay there, and those who have yet to leave for their place where they are now. */
  private takenBut(id: string, things = this.paths.things()): readonly Room[] {
    return [...this.staysBut(id, things), ...this.aboutToLeave(id)];
  }

  /** The same for somebody on their way: whoever waits for them to leave comes to stand there only once they have. */
  private metBy(goer: Goer): readonly Room[] {
    const { id } = goer.bound;
    return [...this.staysBut(id, this.paths.things(), ({ waits, bound }) => goer.waits && waits && this.isInPlaceOf(goer, bound)), ...this.aboutToLeave(id)];
  }

  /** The room that all takes that is to stay there but somebody: things, beds, and everybody else in their place, but for those who are yet to come there. */
  private staysBut(id: string, things = this.paths.things(), comesLater: (other: Goer) => boolean = () => false): readonly Room[] {
    const others = [...this.goers.values()].filter((other) => other.bound.id !== id && !comesLater(other));
    return [...things, ...this.bedsThere.map(bedRoom), ...others.flatMap(({ bound }) => this.roomIn(bound.id, inPlace(bound)))];
  }

  /** The room that those others take now who have yet to leave for their place. */
  private aboutToLeave(id: string): readonly Room[] {
    const stillHere = this.about().filter(({ bound, waits, setsOff, lent }) => bound.id !== id && !lent && (waits || this.now < setsOff));
    return stillHere.flatMap((goer) => this.untilTheyLeave(goer).flatMap((stance) => this.roomIn(goer.bound.id, stance)));
  }

  /** How somebody is who has yet to leave for their place, and, if they were called there before they had come to rest in another, how they will be in that: they may go on to it first. */
  private untilTheyLeave(goer: Goer): readonly Stance[] {
    const now = this.nowOf(goer);
    if (!now) return [];
    return goer.waits && !goer.lent && this.now < goer.rests ? [now, goer.performer.at(Infinity)] : [now];
  }

  /** The room somebody takes at each of so many looks from now on, and where. */
  private takesOf({ bound, performer }: Goer, looks: number): Takes {
    const { id } = bound;
    return Array.from({ length: looks }, (_, look) => {
      const { pose, ...at } = atItsFoot(performer.at(this.now + look / LOOKS));
      return taking(pose.over ? this.paths.rooms(id, this.walksOf(bound)) : this.roomOf(id, pose))(placed(at));
    });
  }

  /** The room somebody takes who does this here, however they move as they do; none of their own in a bed. */
  private roomIn(id: string, stance: Stance): readonly Room[] {
    const there = atItsFoot(stance);
    return isLying(there.pose) ? [] : [roomThere(this.roomOf(id, there.pose), there)];
  }

  private roomOf(id: string, pose: Pose): Room {
    return this.paths.rooms(id, [byItself(pose)]);
  }

  /** Whether somebody stands where this one is to be, or where their bed is, or may still come to, or has yet to get up from the same bed. */
  private isInPlaceOf(goer: Goer, place: Bound): boolean {
    const lies = isLying(poseIn(place));
    if (lies && isAmong(this.bedsLeftBy(goer), place)) return true;
    const there = lies ? [bedRoom(place)] : this.roomIn(place.id, inPlace(place));
    return this.untilTheyLeave(goer).some((stance) => this.roomIn(goer.bound.id, stance).some((room) => there.some((other) => between(room, other) < 0)));
  }

  /** Where somebody new waits to come in: in nobody's way, nor where any of those come by who go these `ways` already. */
  private entranceFor(id: string, comesIn: GroundPoint, ways: readonly Takes[]): Standing {
    const places = Array.from({ length: COMING_IN.rows * COMING_IN.perRow }, (_, index) => {
      const off = index % COMING_IN.perRow;
      return { x: comesIn.x + (off % 2 === 0 ? -1 : 1) * Math.ceil(off / 2) * COMING_IN.apart, z: comesIn.z - Math.floor(index / COMING_IN.perRow) * COMING_IN.apart, turn: HEADING_IN };
    });
    // Whoever came in before may have hardly set off.
    const now = [...this.goers.values()].flatMap((goer) => this.untilTheyLeave(goer).flatMap((stance) => this.roomIn(goer.bound.id, stance)));
    const room = this.paths.rooms(id, STANDS);
    const isPassed = (place: Standing) => {
      const there = taking(roomThere(room, place))(HERE);
      return ways.some((way) => way.some((at) => at.meets(there)));
    };
    const quiet = places.filter((place) => !isPassed(place));
    return firstFree(quiet.length > 0 ? quiet : places, room, [...this.staysBut(id), ...now])?.place ?? { ...comesIn, turn: HEADING_IN };
  }
}

/** Where somebody stands once they have got to their feet, and how they do that. */
interface GetsUp {
  readonly by: Standing;
  readonly acts: readonly Act[];
  /** How far they step back before they turn, in metres, where what they stand right before leaves no room for that. */
  readonly stepsBack?: number;
}

/** Where somebody's walk ends, and what they do from there to be in their place. */
interface GoesDown {
  readonly by: Standing;
  readonly acts: (there: Standing) => readonly Act[];
  /** The place they step up to from there, straight ahead, where what stands right before it leaves no room to turn in it. */
  readonly stepsUpTo?: Standing;
}

interface Ends {
  readonly up: GetsUp;
  readonly down: GoesDown;
}

/** Somebody's steps from where they have got to their feet to where they go down. */
interface WayThere extends Tried, Ends {}

/** Whether a way may be clearer for getting up elsewhere, or for going down elsewhere: only where it is near there that it touches something, in these spots. One is tried at a time, as neither makes the other any clearer. */
function mayHelp({ up, down }: Ends, best: Ends, touched: readonly GroundPoint[]): boolean {
  const [isOtherStart, isOtherEnd] = [!isSameStart(up, best.up), !isSameEnd(down, best.down)];
  const end = isOtherStart ? best.up.by : best.down.by;
  return isOtherStart !== isOtherEnd && touched.some((spot) => apart(spot, end) < NEAR_AN_END);
}

/** Whether two places are both on the ground, or on one loft. */
const isOnOneFloor = ({ loft }: Stance, other: Stance): boolean => (loft && other.loft ? apart(loft, other.loft) < SAME_PLACE : loft === other.loft);

const isSamePlace = (one: Standing, other: Standing): boolean => one.x === other.x && one.z === other.z && one.turn === other.turn;

const isSameStart = (one: GetsUp, other: GetsUp): boolean => isSamePlace(one.by, other.by) && one.stepsBack === other.stepsBack;

const isSameEnd = (one: GoesDown, other: GoesDown): boolean => isSamePlace(one.by, other.by);

/** How somebody may get to their feet from whatever they do, clear of everything, the likeliest first: there are two sides to a bed. */
function getsUpFrom(stance: Stance, bound: GroundPoint, room: Room, taken: readonly Room[], gait: Gait, fences?: readonly Obstacle[]): readonly GetsUp[] {
  if (isLying(stance.pose)) return sidesOf(stance, bound, room, taken).map(({ side, place }) => ({ by: place, acts: getsOutOf(stance, side, place, stance.pose.raised) }));
  if (!isLow(stance.pose)) return leavesFrom(stance, room, taken, gait, fences);
  const { place } = standsBy(stance, room, taken);
  return [{ by: place, acts: [standsUp(stance, place)] }];
}

/** How somebody sets off who is on their feet, the likeliest first: at once, unless they have more room to turn a step back, or that step first. Whoever had their hands full and takes up what they hold as they go lets them come down first. */
function leavesFrom(stance: Stance, room: Room, taken: readonly Room[], gait: Gait, fences?: readonly Obstacle[]): readonly GetsUp[] {
  const { atOnce, behind } = stepsBehind(stance, room, taken, fences);
  const acts = stance.pose.holds || !gait.stands.holds ? [] : [stays(standing(stance, { ...POSES.stand, holds: false }), HANDS_COME_DOWN)];
  return [...(atOnce ? [{ by: stance, acts }] : []), ...behind.map(({ far }) => ({ by: stance, acts, stepsBack: far }))];
}

/** Whether somebody may turn right where they stand, or in their place, as they have no more room a step behind it; and how far such a step may take them, the likeliest first: no further than they need to, or as far as they have room, or anything between. */
function stepsBehind(at: Standing, room: Room, taken: readonly Room[], fences?: readonly Obstacle[]): { readonly atOnce: boolean; readonly behind: readonly { readonly by: Standing; readonly far: number }[] } {
  const steps = STEPS_BACK.map((far) => ({ far, by: besideOf(at, { x: 0, out: -far, turn: 0 }) }));
  const places = steps.map(({ by }) => by);
  const [here, near, furthest] = [[at], places, places.toReversed()].map((all) => firstFree(all, turning(room, SHUFFLES[0]), taken, fences)) as [FreePlace, FreePlace, FreePlace];
  const likely = [near, furthest].map(({ place }) => steps.find(({ by }) => by === place) as (typeof steps)[number]);
  return { atOnce: here.free >= 0 || near.free <= here.free, behind: [...new Set([...likely, ...steps])] };
}

/** Where somebody may walk to who is bound for a place, the likeliest first. */
function goesDownTo(place: Stance, from: GroundPoint, room: Room, taken: readonly Room[], fences?: readonly Obstacle[]): readonly GoesDown[] {
  if (isLying(place.pose)) return sidesOf(place, from, room, taken).map(({ side, place: by }) => ({ by, acts: (there) => getsInto(place, side, there) }));
  if (isLow(place.pose)) return [{ by: standsBy(place, room, taken).place, acts: (there) => [goesDown(there, place)] }];
  const { behind } = stepsBehind(place, room, taken, fences);
  return [{ by: place, acts: () => [] }, ...behind.map(({ by }) => ({ by, acts: () => [], stepsUpTo: place }))];
}

/** The sides of a bed to get in or out on: first the one with more room, or, with room enough on both, where one needn't step far aside, and the one nearer to where one comes from or goes to. */
function sidesOf(bed: Standing, other: GroundPoint, room: Room, taken: readonly Room[]): readonly { readonly side: Side; readonly place: Standing }[] {
  const sides = SIDES.map((side) => {
    const edge = besideBed(bed, side);
    const by = standsBy(edge, room, taken);
    return { side, ...by, far: apart(by.place, other) + STEPS_ASIDE * apart(by.place, edge) };
  });
  return sides.toSorted((one, two) => Math.min(two.free, FREE) - Math.min(one.free, FREE) || one.far - two.far);
}
