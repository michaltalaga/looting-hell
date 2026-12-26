import type { Arrangement, Placement } from "../road/arrangeBand";
import type { GroundPoint, Standing } from "../road/ground";
import { POSES } from "../road/poses";
import { bedAt, somebodyAt } from "./inTheWay";
import type { Act, Stance } from "./performer";
import { Performer } from "./performer";
import type { Track } from "./takingTurns";
import { APART, LOOKS, Turns } from "./takingTurns";
import { BED_MOVES, besideBed, clearOfBed, getsInto, getsOutOf, goesDown, isLow, isLying, SIDES, standsUp } from "./upAndDown";
import type { Side } from "./upAndDown";
import { endOf, standing, stays, walks } from "./walking";
import type { Walker } from "./walking";
import type { Obstacle } from "./wayRound";
import { apart, distanceTo, wayRound } from "./wayRound";

/** What whoever goes somewhere in the camp needs of it. */
export interface Paths {
  readonly walker: Walker;
  /** Whether somebody has all of these moves at hand; those they lack are made ready. */
  hasReady(id: string, moves: readonly string[]): boolean;
  /** What stands where nobody can walk, besides beds and people. */
  inTheWay(): readonly Obstacle[];
}

/** How many rounds of steps whoever goes somewhere takes a second. */
const PACE = 1.2;
/** Places nearer to each other than this are one, in metres. */
const SAME_PLACE = 0.2;
/** There is room enough beside a bed where one is this far from anything, in metres. */
const ROOM_ENOUGH = 0.6;
/** Whoever has come to their place is counted as on the move for this much longer, in seconds: until their last move has flowed into what they do there. */
const COMES_TO_REST = 0.5;
const EVERYBODYS_MOVES: readonly string[] = [POSES.stand.clip, "walk"];

/** Somebody in the camp: where they belong, and how they get there. */
interface Goer {
  readonly bound: Placement;
  readonly performer: Performer;
  /** Whether they still have to be sent there. */
  readonly waits: boolean;
  /** When they are on their feet and walk, when they come to their place, and when they have come to rest there. */
  readonly setsOff: number;
  readonly arrives: number;
  readonly rests: number;
  /** The bed they got up from to go there. */
  readonly leaves: Standing | null;
  /** How they are while they are lent out, such as to carry a stretcher; null for whoever is their own master. */
  readonly lent: (() => Stance | null) | null;
}

/** How somebody is who is where they belong. */
export const inPlace = (at: Placement): Stance => standing(at, POSES[at.doing]);
const atRest = (bound: Placement): Goer => ({ bound, performer: new Performer(inPlace(bound)), waits: false, setsOff: -Infinity, arrives: -Infinity, rests: -Infinity, leaves: null, lent: null });
const isAlike = (one: Placement, other: Placement): boolean => one.x === other.x && one.z === other.z && one.turn === other.turn && one.doing === other.doing;

/** Somebody who is to be here from now on. */
const rebound = (goer: Goer, bound: Placement): Goer => ({ ...goer, bound, waits: goer.waits || !isAlike(goer.bound, bound) });

/**
 * Everybody in the camp as they are, moment by moment. Whoever is given another place gets to their feet, walks there round
 * what stands or lies in the way, and only then does what is done there. It draws nothing.
 */
export class Goings {
  private readonly paths: Paths;
  private readonly turns = new Turns();
  private goers: ReadonlyMap<string, Goer> = new Map();
  /** Where everybody belongs, and who is sent elsewhere for now. */
  private own: ReadonlyMap<string, Placement> = new Map();
  private readonly elsewhere = new Map<string, Placement>();
  private beds: readonly Standing[] = [];
  private now = 0;
  /** When the next one may set off at the soonest: people don't all get up at once. */
  private nextFrom = 0;

  constructor(paths: Paths) {
    this.paths = paths;
  }

  /** Everybody is to be in these places from now on. They go there on foot, whoever is new from where one comes into the camp; with no such place, everybody is where they belong at once. */
  settle({ fighters, villagers, beds }: Arrangement, comesIn: GroundPoint | null): void {
    const before = this.goers;
    this.beds = beds;
    const everybody = [...fighters, ...villagers];
    this.own = new Map(everybody.map((somebody) => [somebody.id, somebody]));
    this.goers = new Map(everybody.map((own) => {
      const goer = before.get(own.id);
      const bound = this.elsewhere.get(own.id) ?? own;
      if (goer?.lent) return [own.id, rebound(goer, bound)];
      if (!comesIn) return [own.id, atRest(bound)];
      if (!goer) return [own.id, { ...atRest(bound), performer: new Performer(standing({ ...comesIn, turn: 0 })), waits: true }];
      return [own.id, rebound(goer, bound)];
    }));
  }

  /** Has whoever sets off from now on keep clear of something that goes these ways, starting now; with none, nobody has to any more. */
  giveWayTo(id: string, tracks: readonly Track[]): void {
    this.turns.giveWayTo(id, tracks, this.now);
  }

  /** Where everybody who is on the move, or about to be, will be for so many looks from now on. */
  tracksAhead(looks: number): readonly Track[] {
    const movers = [...this.goers.values()].filter(({ waits, rests, lent }) => !lent && (waits || this.now < rests));
    return movers.map(({ performer }) => Array.from({ length: looks }, (_, look) => performer.at(this.now + look / LOOKS)));
  }

  /** Sends somebody to do something elsewhere, on foot, until they are sent back to where they belong with null. */
  send(id: string, errand: Pick<Placement, "x" | "z" | "turn" | "doing"> | null): void {
    const [goer, own] = [this.goers.get(id), this.own.get(id)];
    if (!goer || !own) return;
    const bound = errand ? { ...own, ...errand } : own;
    if (errand) this.elsewhere.set(id, bound);
    else this.elsewhere.delete(id);
    this.goers = new Map([...this.goers, [id, rebound(goer, bound)]]);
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
    this.goers = new Map([...this.goers, [id, { ...goer, performer: new Performer(goer.lent() ?? inPlace(goer.bound), this.now), lent: null, waits: goer.waits || !stays }]]);
  }

  /** Has somebody be where they belong at once. */
  putInPlace(id: string): void {
    const own = this.own.get(id);
    this.elsewhere.delete(id);
    if (own) this.goers = new Map([...this.goers, [id, atRest(own)]]);
  }

  /** Lets so many seconds pass. Those who are to go somewhere wait until all of them have their moves at hand, so that they can keep out of each other's way; then one is sent each time, as working out a walk takes a while. */
  pass(seconds: number): void {
    this.now += seconds;
    const waiting = [...this.goers.values()].filter(({ waits, lent }) => waits && !lent);
    const isReady = waiting.map((goer) => this.paths.hasReady(goer.bound.id, this.movesOf(goer))).every(Boolean);
    const [next] = waiting;
    if (!next || !isReady) return;
    const from = Math.max(this.now, this.nextFrom);
    this.nextFrom = from + APART;
    this.goers = new Map([...this.goers, [next.bound.id, this.sent(next, from)]]);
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

  private nowOf({ performer, lent }: Goer): Stance | null {
    return lent ? lent() : performer.at(this.now);
  }

  private movesOf({ bound, performer }: Goer): readonly string[] {
    const there = POSES[bound.doing];
    const isInBed = isLying(there) || isLying(performer.at(this.now).pose);
    return [...EVERYBODYS_MOVES, there.clip, ...(isInBed ? BED_MOVES : [])];
  }

  /** Has somebody go to their place, no sooner than `soonest` if they are still in another; one already on the way turns to it at once. */
  private sent(goer: Goer, soonest: number): Goer {
    const { bound, performer } = goer;
    const isUnderWay = this.now < goer.arrives;
    const free = Math.max(this.now, isUnderWay ? goer.setsOff : performer.freeAt);
    const stance = performer.at(free);
    const place = inPlace(bound);
    if (!isUnderWay && !isLying(stance.pose) && !isLying(place.pose) && apart(stance, bound) < SAME_PLACE) {
      const getsUp = isLow(stance.pose) && !isLow(place.pose) ? [standsUp(stance)] : [];
      return { ...goer, waits: false, leaves: null, rests: performer.from(free, ...getsUp, stays(place, 0)) + COMES_TO_REST };
    }
    const leaves = isLying(stance.pose) ? { x: stance.x, z: stance.z, turn: stance.turn } : null;
    const others = this.inTheWayOf(bound.id);
    const { rising, by } = isUnderWay ? AS_THEY_ARE : getsUpFrom(stance, bound, [...others, ...this.stillHere(bound.id)]);
    const from = rising.reduce((_, { lasts, at }) => at(lasts), stance);
    const entrance = isLying(place.pose) ? roomierSide(bound, from, others) : null;
    const goal = entrance?.at ?? bound;
    const way = [...by, ...wayRound(by[0] ?? from, entrance?.clear ?? goal, others), ...(entrance ? [goal] : [])];
    const footings = this.paths.walker(bound.id, from, way, { rounds: PACE, turn: goal.turn });
    const rises = rising.reduce((sum, { lasts }) => sum + lasts, 0);
    const turn = this.turns.after(Math.max(free, soonest), { id: bound.id, rises, there: footings, stays: 0, back: [] });
    const setsOff = isUnderWay ? free : turn.setsOff;
    const walk = walks(footings);
    const there = endOf(footings, goal);
    const [settling, settled] = entrance ? [getsInto(bound, entrance.side, there), place] : isLow(place.pose) ? [[goesDown(there, place)], place] : [[], { ...place, ...there }];
    performer.from(isUnderWay ? free : turn.rises, ...rising, ...(rising.length > 0 ? [stays(standing(from), 0)] : []));
    const rests = performer.thereafter(setsOff, walk, ...settling, stays(settled, 0)) + COMES_TO_REST;
    return { ...goer, waits: false, setsOff, arrives: setsOff + walk.lasts, rests, leaves };
  }

  /** What somebody has to go round: things, beds, and everybody else in their place, whether or not they are back there yet. */
  inTheWayOf(id: string): readonly Obstacle[] {
    const others = [...this.goers.values()].filter(({ bound }) => bound.id !== id && !isLying(POSES[bound.doing]));
    return [...this.paths.inTheWay(), ...this.bedsOut.map(bedAt), ...others.map(({ bound }) => somebodyAt(bound))];
  }

  /** Everybody else where they are now, though they may be about to go. */
  private stillHere(id: string): readonly Obstacle[] {
    return [...this.goers.values()].flatMap((goer) => {
      const at = goer.bound.id === id ? null : this.nowOf(goer);
      return at ? [somebodyAt(at)] : [];
    });
  }
}

/** How somebody gets to their feet, and the place to step to before they go anywhere, if there is one. */
interface GettingUp {
  readonly rising: readonly Act[];
  readonly by: readonly GroundPoint[];
}
const AS_THEY_ARE: GettingUp = { rising: [], by: [] };

/** Gets to their feet from whatever they do, out of a bed on the side with more room. */
function getsUpFrom(stance: Stance, bound: GroundPoint, others: readonly Obstacle[]): GettingUp {
  if (!isLying(stance.pose)) return isLow(stance.pose) ? { rising: [standsUp(stance)], by: [] } : AS_THEY_ARE;
  const { side, clear } = roomierSide(stance, bound, others);
  return { rising: getsOutOf(stance, side, stance.pose.raised), by: [clear] };
}

/** On which side of a bed one gets in or out: where there is more room, or, with room enough on both, the one nearer to where one comes from or goes to. */
function roomierSide(bed: Standing, other: GroundPoint, others: readonly Obstacle[]): { readonly side: Side; readonly at: Standing; readonly clear: Standing } {
  const sides = SIDES.map((side) => {
    const at = besideBed(bed, side);
    // The bed itself is as near on either side.
    const room = Math.min(ROOM_ENOUGH, ...others.filter((obstacle) => distanceTo(obstacle, bed) > SAME_PLACE).map((obstacle) => distanceTo(obstacle, at) - obstacle.clear));
    return { side, at, clear: clearOfBed(bed, side), room };
  });
  return sides.toSorted((one, two) => two.room - one.room || apart(one.at, other) - apart(two.at, other))[0] as (typeof sides)[number];
}
