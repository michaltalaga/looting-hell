import type { Room } from "../../../battle/room/room";
import type { Steps } from "../../../figures/bitByBit";
import type { GroundPoint, Standing } from "../../road/ground";
import type { Tried } from "../clearSteps";
import { bestOf, HARDLY, stepsTried, TOO_NEAR, touchedOn, touchesOn } from "../clearSteps";
import type { Stance } from "../performer";
import type { GetsUp, GoesDown } from "../postures/posture";
import { postureOf } from "../postures/postures";
import type { Walker } from "../walking";
import { backwards, stepsUp } from "../walking";
import { apart } from "../wayRound";
import type { Clock } from "./clock";
import type { Bound, Goer } from "./goer";
import { HARDLY_SHUFFLES } from "./physique";
import type { Physique } from "./physique";
import type { Surroundings } from "./surroundings";

/** After so many ways tried in vain from or to one more spot beside the likeliest, the next is tried: there are ten of them, and others wait to be sent meanwhile. */
const ELSEWHERE_IN_VAIN = 5;
/** The feet of whoever turns on the spot come so far out of where they stand, in metres: hardly, or further, if they walk into something from there otherwise. */
const SHUFFLES = [HARDLY_SHUFFLES, 0.25, 0.4] as const;
/** What somebody brushes so near to where they get up or go down may be clear from another side of there, in metres. */
const NEAR_AN_END = 3;

/** Where somebody gets to their feet, and where they go down in their place. */
interface Ends {
  readonly up: GetsUp;
  readonly down: GoesDown;
}

/** Somebody's steps from where they have got to their feet to where they go down. */
export interface WayThere extends Tried, Ends {}

/** What somebody asks for a way for. */
export interface Asked {
  readonly goer: Goer;
  /** How they are where they set off, and how they are to be in their place, both on the ground. */
  readonly from: Stance;
  readonly place: Stance;
  /** What they are to pass before all else, with nothing in the way between. */
  readonly past: readonly GroundPoint[];
  /** When whoever walks already is to go it; null for anybody else. */
  readonly by: number | null;
  /** The room of those for whom they can wait: rather that than a long way round them. */
  readonly leaving: readonly Room[];
}

/** Which way somebody goes: from what they do now to what they do in their place, clear of everything on the way or touching the least. */
export class WaysThere {
  private readonly walker: Walker;
  private readonly physique: Physique;
  private readonly surroundings: Surroundings;
  private readonly clock: Clock;

  constructor(walker: Walker, physique: Physique, surroundings: Surroundings, clock: Clock) {
    this.walker = walker;
    this.physique = physique;
    this.surroundings = surroundings;
    this.clock = clock;
  }

  /** The best way, found bit by bit. Null where the likeliest one touches anybody of those `leaving`. */
  *find({ goer, from, place, past, by, leaving }: Asked): Steps<WayThere | null> {
    const [room, taken] = [this.physique.roomWalking(goer.bound), this.surroundings.metBy(goer)];
    let best: WayThere | null = null;
    let touched: readonly GroundPoint[] = [];
    for (const ends of this.endsTried(goer.bound, from, place, past, by !== null)) {
      if (best && !mayHelp(ends, best, touched)) continue;
      const ways = this.waysTried(goer, ends, past, best?.keeps);
      if (!best) {
        let likeliest = ways.next().value;
        while (likeliest === null) {
          yield;
          likeliest = ways.next().value;
        }
        if (!likeliest || touchesOn(likeliest.footings, room, leaving) > 0) return null;
        best = likeliest;
      }
      best = yield* bestOf(ways, best, () => this.clock.isDue(by), touched.length > 0 ? ELSEWHERE_IN_VAIN : undefined);
      if (!best || best.touches <= HARDLY || this.clock.isDue(by)) break;
      touched = touchedOn(best.footings, room, taken, best.since, this.surroundings.fences).map(({ at }) => at);
      yield;
    }
    return best;
  }

  /** Whether something has come to stand in a way since it was found. */
  isCutOff({ footings, since, touches }: WayThere, goer: Goer): boolean {
    return touchesOn(footings, this.physique.roomWalking(goer.bound), this.surroundings.metBy(goer), since, this.surroundings.fences) > touches + HARDLY;
  }

  /** Whether a way leads right through something, and not only too near by it. */
  leadsThroughSomething({ footings, since }: WayThere, goer: Goer): boolean {
    return touchedOn(footings, this.physique.roomWalking(goer.bound), this.surroundings.metBy(goer), since, this.surroundings.fences).some(({ deep }) => deep > TOO_NEAR);
  }

  /** Where somebody may get to their feet, if they aren't on them yet, and where they may go down in their place, the likeliest first: there may be room to stand on a side of a bed, but no way out from there. */
  private endsTried(bound: Bound, from: Stance, place: Stance, past: readonly GroundPoint[], isUnderWay: boolean): readonly Ends[] {
    const [leaves, comes] = [postureOf(from.pose), postureOf(place.pose)];
    const turnsOnTheSpot = (!isUnderWay && leaves.isBeside) || comes.isBeside;
    // Whoever has got up turns to where they go, and to where they sit down once they have come there.
    const walking = this.physique.roomWalking(bound);
    const toTurn = turnsOnTheSpot ? SHUFFLES.map((shuffles) => this.physique.roomTurning(bound.id, shuffles)) : [walking];
    const [taken, fences, gait] = [this.surroundings.roundSomebody(bound.id), this.surroundings.fences, this.physique.gaitOf(bound)];
    const around = toTurn.map((room) => ({ room, walking, taken, fences, gait }));
    const ups = isUnderWay || past.length > 0 ? [{ by: from, acts: [] }] : around.flatMap((each) => leaves.getsUp(from, place, each));
    const downs = around.flatMap((each) => comes.goesDown(place, past.at(-1) ?? from, each));
    return downs.filter(isFirst(isSameEnd)).flatMap((down) => ups.filter(isFirst(isSameStart)).map((up) => ({ up, down })));
  }

  /** Ways from where somebody has got to their feet, `past` these places, to where they go down, the likeliest first, which is one as far off everything as the best so far `keeps`; null each time none has been found yet. */
  private *waysTried(goer: Goer, ends: Ends, past: readonly GroundPoint[], keeps: number | undefined): Generator<WayThere | null, undefined> {
    const { walker } = this;
    const { id } = goer.bound;
    const gait = this.physique.gaitOf(goer.bound);
    const { up, down } = ends;
    const first = up.stepsBack ? backwards(walker, id, up.by, up.stepsBack, gait) : [];
    // Those steps were work enough for one picture.
    if (up.stepsBack) yield null;
    const last = (from: Standing) => (down.stepsUpTo ? stepsUp(walker, id, from, down.stepsUpTo, gait) : []);
    const steps = stepsTried(walker, { id, room: this.physique.roomWalking(goer.bound), gait }, up.by, down.by, this.surroundings.metBy(goer), { fences: this.surroundings.fences, past, first, last, keeps });
    for (const tried of steps) yield tried && { ...ends, ...tried };
  }
}

/** Whether a way may be clearer for getting up elsewhere, or for going down elsewhere: only where it is near there that it touches something, in these spots. One is tried at a time, as neither makes the other any clearer. */
function mayHelp({ up, down }: Ends, best: Ends, touched: readonly GroundPoint[]): boolean {
  const [isOtherStart, isOtherEnd] = [!isSameStart(up, best.up), !isSameEnd(down, best.down)];
  const end = isOtherStart ? best.up.by : best.down.by;
  return isOtherStart !== isOtherEnd && touched.some((spot) => apart(spot, end) < NEAR_AN_END);
}

const isSameSpot = (one: Standing, other: Standing): boolean => one.x === other.x && one.z === other.z && one.turn === other.turn;
const isSameStart = (one: GetsUp, other: GetsUp): boolean => isSameSpot(one.by, other.by) && one.stepsBack === other.stepsBack;
const isSameEnd = (one: GoesDown, other: GoesDown): boolean => isSameSpot(one.by, other.by);
const isFirst = <T>(isAlike: (one: T, other: T) => boolean) => (one: T, index: number, all: readonly T[]): boolean => all.findIndex((other) => isAlike(other, one)) === index;
