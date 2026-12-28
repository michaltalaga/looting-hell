import type { BattleFighter, BattleFighterId } from "../../../domain/battle/battleState";
import { facingOnTheWay, facingTo, isStanding } from "../../../domain/battle/battleState";
import type { Point } from "../../../domain/battle/point";
import { atHeight, heightOf, isSameSpot, metresBetween, metresFromWay, partWay } from "../../../domain/battle/point";
import { levelOf } from "../../../domain/battle/storeys";
import type { Courtesies, Courtesy } from "./courtesies";
import type { OpenGround } from "./openGround";
import { BESIDE_PEOPLE, comesWithin, SQUEEZED } from "./openGround";

/** How far to the side of their way somebody steps to let another by, in radians, tried in turn: first to the right, as the other does too. */
const ASIDE = [0, 0.5, 1, 1.5, -0.5, -1, -1.5];
/** Whoever is this near to where their way leads next, in metres, is there, however near to it somebody stands. */
const AS_GOOD_AS_THERE = 0.01;
/** Whoever can't get to where they are bound, for the crowd there, may as well stand this near to it, in metres. */
const AS_GOOD_AS_BOUND_FOR = 3;
/** How far from stairs or a doorway whoever lets others come through first stands and waits, in metres: so that those have room as they leave it. */
const WAITS_OFF = 2;

/** Whoever or whatever a walker looks out for: another, or something that lies there. */
type Passed = Pick<BattleFighter, "id" | "sideId" | "at" | "route" | "blow">;

/** Everybody on a board while some of them walk about, moved on together in small steps, so that nobody walks through anybody. */
export class Walkers {
  private readonly ground: OpenGround;
  private readonly now: Map<string, BattleFighter>;
  private readonly courtesies: Courtesies;
  /** Those who mind nobody for now, as they would be held up for good. */
  private readonly brushing: ReadonlyMap<BattleFighterId, Point>;
  private readonly things: readonly Passed[];

  /** `things`: where something lies that is walked round, but by whoever comes for it. */
  constructor(fighters: readonly BattleFighter[], ground: OpenGround, courtesies: Courtesies, brushing: ReadonlyMap<BattleFighterId, Point>, things: readonly Point[] = []) {
    this.ground = ground;
    this.courtesies = courtesies;
    this.brushing = brushing;
    this.things = things.map((at) => ({ id: "", sideId: "", at, route: [], blow: null }));
    this.now = new Map(fighters.filter(isStanding).map((fighter) => [fighter.id, fighter]));
  }

  get(id: string): BattleFighter | undefined {
    return this.now.get(id);
  }

  /** Everybody on their way goes on, each as many metres as this says: few, as they look out for each other only between two steps. */
  goOn(metres: (id: string) => number): void {
    for (const { id } of [...this.now.values()].filter(isOnTheWay).toSorted(goesFirst)) this.now.set(id, this.movedOn(this.now.get(id) as BattleFighter, metres(id)));
  }

  /** Whether somebody on their way stands for a reason that ends by itself: they let another by, or wait for a narrow place that one of these, who get on, is in or bound for as well. */
  waitsItsTurn(walker: BattleFighter, getOn: readonly BattleFighter[]): boolean {
    if (this.standsAside(walker)) return true;
    const place = this.ground.narrowAhead(walker.at, walker.route)?.place;
    return place !== undefined && getOn.some((other) => other.id !== walker.id && this.ground.narrowAhead(other.at, other.route)?.place === place);
  }

  /** Those whom somebody right before a narrow place lets come through first, as they come the other way: whoever is nearest to it says which way it goes. */
  private letsBy(walker: BattleFighter): readonly BattleFighter[] {
    const mine = this.ground.narrowAhead(walker.at, walker.route);
    if (!mine || mine.metres === 0 || metresBetween(walker.at, mine.onto) > WAITS_OFF) return [];
    const bound = [...this.now.values()].filter(isOnTheWay).flatMap((fighter) => {
      const narrow = this.ground.narrowAhead(fighter.at, fighter.route);
      return narrow?.place === mine.place ? [{ fighter, narrow }] : [];
    });
    const first = bound.reduce((one, other) => ((other.narrow.metres - one.narrow.metres || (other.fighter.id < one.fighter.id ? -1 : 1)) < 0 ? other : one));
    return first.narrow.isForward === mine.isForward ? [] : bound.filter(({ narrow }) => narrow.isForward !== mine.isForward).map(({ fighter }) => fighter);
  }

  /** Whoever and whatever else is on the board, but for what this one comes for. */
  private othersFor({ id, at, route }: BattleFighter): readonly Passed[] {
    const end = route.at(-1) ?? at;
    return [...[...this.now.values()].filter((other) => other.id !== id), ...this.things.filter((thing) => !isSameSpot(thing.at, end))];
  }

  private movedOn(before: BattleFighter, metres: number): BattleFighter {
    if (!isOnTheWay(before)) return before;
    if (this.brushing.has(before.id)) return this.straightOn(before, metres);
    const others = this.othersFor(before);
    const comers = this.letsBy(before);
    if (comers.length > 0) return this.outOfTheWayOf(comers, before, metres, others);
    const standing = others.filter((other) => !isOnTheWay(other));
    if (this.standsAside(before)) return before;
    const walker = this.courtesyOf(before) ? before : this.cuttingCorners(before, standing);
    const next = walker.route[0] as Point;
    const distance = metresBetween(walker.at, next);
    if (distance <= AS_GOOD_AS_THERE) return went(walker, next, true);
    const step = Math.min(metres, distance);
    const to = goneToward(walker.at, next, step);
    // Whoever stands there first, as they go away by themselves least of all.
    const inTheWay = [...standing, ...others].find((other) => comesWithin(other.at, walker.at, to, BESIDE_PEOPLE));
    if (!inTheWay) return went(walker, to, distance <= metres);
    const aside = (beside: number) => this.steppedAside(walker, step, others, beside);
    const squeezed = () => (others.some((other) => comesWithin(other.at, walker.at, to, SQUEEZED)) ? null : went(walker, to, distance <= metres));
    if (!isOnTheWay(inTheWay)) {
      // Whoever finds somebody standing where they step aside to goes about it anew.
      this.courtesies.delete(walker.id);
      return this.goingRound(walker, standing) ?? squeezed() ?? aside(SQUEEZED) ?? this.goingBetween(walker, standing) ?? this.letBy(inTheWay, walker) ?? this.changedPlaces(walker, inTheWay);
    }
    const isFirst = goesFirst(walker, inTheWay) < 0;
    if (goTheSameWay(walker, inTheWay)) return isFirst ? squeezed() ?? aside(SQUEEZED) ?? walker : this.makingRoomFor(inTheWay, walker, step, others) ?? walker;
    const past = aside(BESIDE_PEOPLE) ?? squeezed() ?? aside(SQUEEZED);
    if (past || isFirst) return past ?? walker;
    if (this.isLetByBy(inTheWay, walker)) return this.makingRoomFor(inTheWay, walker, step, others) ?? this.changedPlaces(walker, inTheWay);
    // Whoever makes room already waits until there is a way out.
    if (this.courtesyOf(walker)) return walker;
    // Two who meet where there is room for one: whoever has further to go takes another way, or makes room.
    return this.goingRound(walker, others) ?? this.outOfTheWay(walker, inTheWay) ?? this.letBy(inTheWay, walker) ?? this.changedPlaces(walker, inTheWay);
  }

  /** The walker on along their way, whoever is on it. */
  private straightOn(walker: BattleFighter, metres: number): BattleFighter {
    const next = walker.route[0] as Point;
    return went(walker, goneToward(walker.at, next, metres), metresBetween(walker.at, next) <= metres);
  }

  private isLetByBy(one: Passed, walker: Passed): boolean {
    return this.courtesyOf(one)?.goesBy === walker.id;
  }

  private standsAside(one: BattleFighter): boolean {
    const courtesy = this.courtesyOf(one);
    return courtesy !== null && isSameSpot(one.at, courtesy.aside);
  }

  /** What somebody does for another right now, or null: it ends once that one is past, or goes elsewhere. */
  private courtesyOf({ id, at, route }: Passed): Courtesy | null {
    const courtesy = this.courtesies.get(id);
    const other = this.now.get(courtesy?.goesBy ?? "");
    const isAtIt = courtesy && [at, ...route].some((spot) => isSameSpot(spot, courtesy.aside));
    if (isAtIt && other && comesBy(other, courtesy.metAt)) return courtesy;
    this.courtesies.delete(id);
    return null;
  }

  /** The walker, who goes on as soon as one of their own is out of their way; null where that one can't get out of it. */
  private letBy({ id }: Passed, walker: BattleFighter): BattleFighter | null {
    const other = this.now.get(id);
    const aside = other ? this.outOfTheWay(other, walker) : null;
    if (aside) this.now.set(id, aside);
    return aside && walker;
  }

  /**
   * Somebody on their way to the nearest cell where they don't stand in the way of one of their own, and from there on to where they
   * were bound, or back, but that nobody goes back to stand on stairs, where the next to come by would send them away again; null where there is no such cell.
   */
  private outOfTheWay(one: BattleFighter, walker: Passed): BattleFighter | null {
    if (one.sideId !== walker.sideId || this.brushing.has(one.id) || [one, walker].every((each) => this.ground.isOpenFor(each)) || this.courtesyOf(one) || this.isLetByBy(walker, one)) return null;
    const others = this.othersFor(one);
    const staying = others.filter((other) => other.id === walker.id || !isOnTheWay(other));
    const end = one.route.at(-1) ?? one.at;
    const staysAside = !isOnTheWay(one) && this.ground.isAtStairs(end);
    const willDo = (cell: Point) => !comesBy(walker, cell) && !this.ground.isTaken(cell, others.map((other) => other.route.at(-1) ?? other.at)) && !(staysAside && this.ground.isAtStairs(cell));
    const there = this.ground.wayTo(one.at, willDo, staying.map(({ at }) => at));
    const aside = there?.at(-1);
    const back = aside && (staysAside ? [] : this.ground.wayThrough(aside, (cell) => isSameSpot(cell, end), []));
    if (!there || !aside || !back) return null;
    this.courtesies.set(one.id, { goesBy: walker.id, metAt: one.at, aside });
    return { ...one, route: [...there, ...back] };
  }

  /** Somebody who waits for these to come by, a step back from the first of them whose way they stand in. */
  private outOfTheWayOf(comers: readonly BattleFighter[], waiting: BattleFighter, step: number, others: readonly Passed[]): BattleFighter {
    for (const comer of comers) {
      const aside = this.makingRoomFor(comer, waiting, step, others);
      if (aside) return aside;
    }
    return waiting;
  }

  /** The walker straight on to the spot after the next, where nothing and nobody who stands there is in between from here on. */
  private cuttingCorners(walker: BattleFighter, standing: readonly Passed[]): BattleFighter {
    const { at, route } = walker;
    const after = route[1];
    return after && this.ground.isClear(at, after, standing.map((other) => other.at)) ? { ...walker, route: route.slice(1) } : walker;
  }

  /** The walker on another way to where they are bound, round these who are in the one they were on; null where there is none, or it begins no better. */
  private goingRound(walker: BattleFighter, others: readonly Passed[]): BattleFighter | null {
    const people = others.map(({ at }) => at);
    const end = walker.route.at(-1) as Point;
    const route = this.ground.wayTo(walker.at, (cell) => isSameSpot(cell, end), people);
    const first = route?.[0];
    if (!route || !first || people.some((one) => comesWithin(one, walker.at, goneToward(walker.at, first, SQUEEZED), BESIDE_PEOPLE))) return null;
    return { ...walker, route };
  }

  /** The walker on a way between those who stand about, where they leave none round them and it isn't the one they are on; else null. */
  private goingBetween(walker: BattleFighter, standing: readonly Passed[]): BattleFighter | null {
    const end = walker.route.at(-1) as Point;
    const route = this.ground.wayThrough(walker.at, (cell) => isSameSpot(cell, end), standing.map(({ at }) => at));
    return route && !route.every((spot, index) => isSameSpot(spot, walker.route[index] ?? walker.at)) ? { ...walker, route } : null;
  }

  /**
   * Where there is no way past one of their own, that one goes on in the walker's place, and the walker takes theirs. Where either's way
   * leads through a narrow place they do so only if one's end is as good as the other's, and not where they would be in each other's way as before.
   * Whoever minds nobody gets out of the way by themselves: given another way at every step, they would never set out on any.
   */
  private changedPlaces(walker: BattleFighter, { id }: Passed): BattleFighter {
    const other = this.now.get(id);
    if (other?.sideId !== walker.sideId || this.brushing.has(id)) return walker;
    const [one, another] = [this.taking(walker, isOnTheWay(other) ? other.route : [other.at]), this.taking(other, walker.route)];
    if (![walker, other].every((each) => this.ground.isOpenFor(each))) {
      const [mine, theirs] = [walker.route.at(-1) as Point, other.route.at(-1) ?? other.at];
      if (levelOf(mine) !== levelOf(theirs) || metresBetween(mine, theirs) > AS_GOOD_AS_BOUND_FOR) return walker;
      if (isOnTheWay(other) && (isInTheWayOf(one, another) || isInTheWayOf(another, one))) return walker;
    }
    this.now.set(other.id, another);
    return one;
  }

  /** The walker on another's way, or on one of their own to its end where something stands between them and where it leads next. */
  private taking(walker: BattleFighter, route: readonly Point[]): BattleFighter {
    if (this.ground.isClear(walker.at, route[0] as Point)) return { ...walker, route };
    const end = route.at(-1) as Point;
    return { ...walker, route: this.ground.wayThrough(walker.at, (cell) => isSameSpot(cell, end), []) ?? route };
  }

  /** The walker a step back from one who goes first, where they stand in the way of that one's next steps; null where they don't, or can't. */
  private makingRoomFor(first: Passed, walker: BattleFighter, step: number, others: readonly Passed[]): BattleFighter | null {
    const { at, route } = walker;
    if (!isInTheWayOf(walker, first)) return null;
    const through = goneToward(first.at, first.route[0] as Point, SQUEEZED);
    const to = this.stepTo(at, partWay(through, at, 2), step, others, SQUEEZED);
    // From there the way on may lead over a corner, so it goes by the spot they left.
    return to && went({ ...walker, route: this.ground.isClear(to, route[0] as Point) ? route : [at, ...route] }, to, false);
  }

  /** The walker a step to the side of their way, where that brings them this near to nobody; null where there is no such step. */
  private steppedAside(walker: BattleFighter, step: number, others: readonly Passed[], beside: number): BattleFighter | null {
    const next = walker.route[0] as Point;
    const to = this.stepTo(walker.at, next, step, others, beside, (spot) => this.ground.isClear(spot, next));
    return to && went(walker, to, false);
  }

  /** The spot a step from here leads to: toward this one, or as little to the side of that as brings one this near to nobody. */
  private stepTo(from: Point, toward: Point, step: number, others: readonly Passed[], beside: number, does: (spot: Point) => boolean = () => true): Point | null {
    const ahead = Math.atan2(toward.x - from.x, toward.z - from.z);
    const spots = ASIDE.map((turn) => atHeight({ x: from.x + step * Math.sin(ahead + turn), z: from.z + step * Math.cos(ahead + turn) }, heightOf(from)));
    return spots.find((spot) => !others.some((other) => comesWithin(other.at, from, spot, beside)) && this.ground.isClear(from, spot) && does(spot)) ?? null;
  }
}

/** Whether somebody goes anywhere now: one who has just struck finishes that first. */
export function isOnTheWay({ route, blow }: Pick<BattleFighter, "route" | "blow">): boolean {
  return route.length > 0 && blow === null;
}

function went(walker: BattleFighter, to: Point, arrives: boolean): BattleFighter {
  return { ...walker, at: to, facing: facingOnTheWay(walker, to), route: arrives ? walker.route.slice(1) : walker.route };
}

/** Whether somebody stands right where another goes next. */
function isInTheWayOf(one: Passed, walker: Passed): boolean {
  return comesWithin(one.at, walker.at, goneToward(walker.at, walker.route[0] as Point, SQUEEZED), SQUEEZED);
}

/** Whether somebody on their way comes past a spot so near that nobody can stand there. */
function comesBy(walker: Passed, spot: Point): boolean {
  return walker.route.some((next, index) => metresFromWay(spot, walker.route[index - 1] ?? walker.at, next) < BESIDE_PEOPLE);
}

/** Who of two on their way goes first: whoever is nearer to a spot both come through next, or has less far to go. Below 0: the one named first. */
function goesFirst(one: Passed, other: Passed): number {
  const [mine, theirs] = [one.route[0], other.route[0]] as [Point, Point];
  const leads = isSameSpot(mine, theirs) ? metresBetween(mine, one.at) - metresBetween(mine, other.at) : lengthOf(one) - lengthOf(other);
  return leads || (one.id < other.id ? -1 : 1);
}

/** Whether two on their way head for the same spot, or at least not against each other. */
function goTheSameWay(one: Passed, other: Passed): boolean {
  const [mine, theirs] = [one.route[0], other.route[0]] as [Point, Point];
  const [ahead, along] = [facingTo(one.at, mine), facingTo(other.at, theirs)];
  return isSameSpot(mine, theirs) || ahead.x * along.x + ahead.z * along.z > 0;
}

function goneToward(from: Point, to: Point, metres: number): Point {
  const distance = metresBetween(from, to);
  return distance <= metres ? to : partWay(from, to, metres / distance);
}

function lengthOf({ at, route }: Passed): number {
  return route.reduce((so, next, index) => so + metresBetween(route[index - 1] ?? at, next), 0);
}
