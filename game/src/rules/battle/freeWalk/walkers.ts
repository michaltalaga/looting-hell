import type { BattleFighter } from "../../../domain/battle/battleState";
import { facingOnTheWay, facingTo, isStanding } from "../../../domain/battle/battleState";
import type { Point } from "../../../domain/battle/point";
import type { OpenGround } from "./openGround";
import { BESIDE_PEOPLE, comesWithin, SQUEEZED } from "./openGround";

/** How far to the side of their way somebody steps to let another by, in radians, tried in turn: first to the right, as the other does too. */
const ASIDE = [0, 0.5, 1, 1.5, -0.5, -1, -1.5];
/** Whoever is this near to where their way leads next, in metres, is there, however near to it somebody stands. */
const AS_GOOD_AS_THERE = 0.01;

/** Everybody on a board while some of them walk about, moved on together in small steps, so that nobody walks through anybody. */
export class Walkers {
  private readonly ground: OpenGround;
  private readonly now: Map<string, BattleFighter>;

  constructor(fighters: readonly BattleFighter[], ground: OpenGround) {
    this.ground = ground;
    this.now = new Map(fighters.filter(isStanding).map((fighter) => [fighter.id, fighter]));
  }

  get(id: string): BattleFighter | undefined {
    return this.now.get(id);
  }

  /** Everybody on their way goes on, each as many metres as this says: few, as they look out for each other only between two steps. */
  goOn(metres: (id: string) => number): void {
    for (const { id } of [...this.now.values()].filter(isOnTheWay).toSorted(goesFirst)) this.now.set(id, this.movedOn(this.now.get(id) as BattleFighter, metres(id)));
  }

  private movedOn(before: BattleFighter, metres: number): BattleFighter {
    if (!isOnTheWay(before)) return before;
    const others = [...this.now.values()].filter((other) => other.id !== before.id);
    const standing = others.filter((other) => !isOnTheWay(other));
    const walker = this.cuttingCorners(before, standing);
    const next = walker.route[0] as Point;
    const distance = Math.hypot(next.x - walker.at.x, next.z - walker.at.z);
    if (distance <= AS_GOOD_AS_THERE) return went(walker, next, true);
    const step = Math.min(metres, distance);
    const to = goneToward(walker.at, next, step);
    const inTheWay = others.find((other) => comesWithin(other.at, walker.at, to, BESIDE_PEOPLE));
    if (!inTheWay) return went(walker, to, distance <= metres);
    const aside = (beside: number) => this.steppedAside(walker, step, others, beside);
    const squeezed = () => (others.some((other) => comesWithin(other.at, walker.at, to, SQUEEZED)) ? null : went(walker, to, distance <= metres));
    if (!isOnTheWay(inTheWay)) return this.goingRound(walker, standing) ?? squeezed() ?? aside(SQUEEZED) ?? this.goingBetween(walker, standing) ?? this.changedPlaces(walker, inTheWay);
    const isFirst = goesFirst(walker, inTheWay) < 0;
    if (goTheSameWay(walker, inTheWay)) return isFirst ? squeezed() ?? aside(SQUEEZED) ?? walker : this.makingRoomFor(inTheWay, walker, step, others) ?? walker;
    const past = aside(BESIDE_PEOPLE) ?? squeezed() ?? aside(SQUEEZED);
    // Two who meet where there is room for one: whoever has further to go takes another way.
    return past ?? (isFirst ? walker : this.goingRound(walker, others) ?? this.changedPlaces(walker, inTheWay));
  }

  /** The walker straight on to the spot after the next, where nothing and nobody who stands there is in between from here on. */
  private cuttingCorners(walker: BattleFighter, standing: readonly BattleFighter[]): BattleFighter {
    const { at, route } = walker;
    const after = route[1];
    return after && this.ground.isClear(at, after, standing.map((other) => other.at)) ? { ...walker, route: route.slice(1) } : walker;
  }

  /** The walker on another way to where they are bound, round these who are in the one they were on; null where there is none, or it begins no better. */
  private goingRound(walker: BattleFighter, others: readonly BattleFighter[]): BattleFighter | null {
    const people = others.map(({ at }) => at);
    const end = walker.route.at(-1) as Point;
    const route = this.ground.wayTo(walker.at, (cell) => isSame(cell, end), people);
    const first = route?.[0];
    if (!route || !first || people.some((one) => comesWithin(one, walker.at, goneToward(walker.at, first, SQUEEZED), BESIDE_PEOPLE))) return null;
    return { ...walker, route };
  }

  /** The walker on a way between those who stand about, where they leave none round them and it isn't the one they are on; else null. */
  private goingBetween(walker: BattleFighter, standing: readonly BattleFighter[]): BattleFighter | null {
    const end = walker.route.at(-1) as Point;
    const route = this.ground.wayThrough(walker.at, (cell) => isSame(cell, end), standing.map(({ at }) => at));
    return route && !route.every((spot, index) => isSame(spot, walker.route[index] ?? walker.at)) ? { ...walker, route } : null;
  }

  /** Where there is no way past one of their own, that one goes on in the walker's place, and the walker takes theirs. */
  private changedPlaces(walker: BattleFighter, other: BattleFighter): BattleFighter {
    if (other.sideId !== walker.sideId) return walker;
    this.now.set(other.id, this.taking(other, walker.route));
    return this.taking(walker, isOnTheWay(other) ? other.route : [other.at]);
  }

  /** The walker on another's way, or on one of their own to its end where something stands between them and where it leads next. */
  private taking(walker: BattleFighter, route: readonly Point[]): BattleFighter {
    if (this.ground.isClear(walker.at, route[0] as Point)) return { ...walker, route };
    const end = route.at(-1) as Point;
    return { ...walker, route: this.ground.wayThrough(walker.at, (cell) => isSame(cell, end), []) ?? route };
  }

  /** The walker a step back from one who goes first, where they stand in the way of that one's next steps; null where they don't, or can't. */
  private makingRoomFor(first: BattleFighter, walker: BattleFighter, step: number, others: readonly BattleFighter[]): BattleFighter | null {
    const { at, route } = walker;
    const through = goneToward(first.at, first.route[0] as Point, SQUEEZED);
    if (!comesWithin(at, first.at, through, SQUEEZED)) return null;
    const to = this.stepTo(at, { x: 2 * at.x - through.x, z: 2 * at.z - through.z }, step, others, SQUEEZED);
    // From there the way on may lead over a corner, so it goes by the spot they left.
    return to && went({ ...walker, route: this.ground.isClear(to, route[0] as Point) ? route : [at, ...route] }, to, false);
  }

  /** The walker a step to the side of their way, where that brings them this near to nobody; null where there is no such step. */
  private steppedAside(walker: BattleFighter, step: number, others: readonly BattleFighter[], beside: number): BattleFighter | null {
    const next = walker.route[0] as Point;
    const to = this.stepTo(walker.at, next, step, others, beside, (spot) => this.ground.isClear(spot, next));
    return to && went(walker, to, false);
  }

  /** The spot a step from here leads to: toward this one, or as little to the side of that as brings one this near to nobody. */
  private stepTo(from: Point, toward: Point, step: number, others: readonly BattleFighter[], beside: number, does: (spot: Point) => boolean = () => true): Point | null {
    const ahead = Math.atan2(toward.x - from.x, toward.z - from.z);
    const spots = ASIDE.map((turn) => ({ x: from.x + step * Math.sin(ahead + turn), z: from.z + step * Math.cos(ahead + turn) }));
    return spots.find((spot) => !others.some((other) => comesWithin(other.at, from, spot, beside)) && this.ground.isClear(from, spot) && does(spot)) ?? null;
  }
}

/** Whether somebody goes anywhere now: one who has just struck finishes that first. */
export function isOnTheWay({ route, blow }: BattleFighter): boolean {
  return route.length > 0 && blow === null;
}

function went(walker: BattleFighter, to: Point, arrives: boolean): BattleFighter {
  return { ...walker, at: to, facing: facingOnTheWay(walker, to), route: arrives ? walker.route.slice(1) : walker.route };
}

const isSame = (one: Point, other: Point): boolean => one.x === other.x && one.z === other.z;

/** Who of two on their way goes first: whoever is nearer to a spot both come through next, or has less far to go. Below 0: the one named first. */
function goesFirst(one: BattleFighter, other: BattleFighter): number {
  const [mine, theirs] = [one.route[0], other.route[0]] as [Point, Point];
  const leads = isSame(mine, theirs) ? Math.hypot(mine.x - one.at.x, mine.z - one.at.z) - Math.hypot(mine.x - other.at.x, mine.z - other.at.z) : lengthOf(one) - lengthOf(other);
  return leads || (one.id < other.id ? -1 : 1);
}

/** Whether two on their way head for the same spot, or at least not against each other. */
function goTheSameWay(one: BattleFighter, other: BattleFighter): boolean {
  const [mine, theirs] = [one.route[0], other.route[0]] as [Point, Point];
  const [ahead, along] = [facingTo(one.at, mine), facingTo(other.at, theirs)];
  return isSame(mine, theirs) || ahead.x * along.x + ahead.z * along.z > 0;
}

function goneToward(from: Point, to: Point, metres: number): Point {
  const distance = Math.hypot(to.x - from.x, to.z - from.z);
  if (distance <= metres) return to;
  return { x: from.x + ((to.x - from.x) * metres) / distance, z: from.z + ((to.z - from.z) * metres) / distance };
}

function lengthOf({ at, route }: BattleFighter): number {
  return route.reduce((so, next, index) => {
    const before = route[index - 1] ?? at;
    return so + Math.hypot(next.x - before.x, next.z - before.z);
  }, 0);
}
