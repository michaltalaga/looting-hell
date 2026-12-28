import type { FighterShown } from "../../application/view/battle/battlePicture";
import type { Footprint } from "../../domain/battle/footprint";
import { covers } from "../../domain/battle/footprint";
import type { Point } from "../../domain/battle/point";
import { atHeight, heightOf } from "../../domain/battle/point";
import type { HouseStoreys, Level } from "../../domain/battle/storeys";
import { A_HAIR, flightAt, isStairwell, levelOf, riseAt, slopeOver, STOREY } from "../../domain/battle/storeys";

/** A spot over the board, or a step from one to another, in metres. */
export type InTheAir = Required<Point>;

/** The straight way that somebody looks along: from where, and a step of it. */
export interface Look {
  readonly from: InTheAir;
  readonly step: InTheAir;
}

/** A spot that a look comes to, and how many steps on. */
interface Met {
  readonly at: Point;
  readonly steps: number;
}

/** One house of a board: its floors, which lie over each other, the one on the ground first, and the storeys these are. */
export interface House {
  readonly floors: readonly Footprint[];
  readonly levels: readonly Level[];
}

/** The houses of a board. */
export function housesIn({ floors }: Pick<HouseStoreys, "floors">): readonly House[] {
  return floors.filter(({ at }) => levelOf(at) === 0).map((ground) => {
    const own = floors.filter((floor) => isOver(floor, ground));
    return { floors: own, levels: own.map(({ at }) => levelOf(at)) };
  });
}

/** Whether two floors are of one house. */
const isOver = (floor: Footprint, other: Footprint): boolean => floor.at.x === other.at.x && floor.at.z === other.at.z;

/** A floor, and the storey to which the house it is of is shown. */
interface FloorInView {
  readonly floor: Footprint;
  readonly shown: Level;
}

/** A board whose houses have no storey but the one on the ground. */
const GROUND_ALONE: HouseStoreys = { floors: [], stairs: [] };

/**
 * What is seen of a battlefield with its houses open, each to one of its storeys: no floor over that one, and nothing under the floors
 * that are left. A house that isn't open is whole, and nothing over the ground is seen in it. From the cellar nothing of the ground is seen.
 */
export class StoreysInView {
  /** The storey the player looks at. */
  readonly level: Level;
  private readonly storeys: HouseStoreys;
  /** The storey each open house is open to. */
  private readonly open: ReadonlyMap<House, Level>;
  private readonly floors: readonly FloorInView[];
  /** Every floor but the ground, which goes on everywhere. */
  private readonly raised: readonly FloorInView[];

  /** Unless told otherwise, every house that has the storey looked at is open to it. */
  constructor(storeys: HouseStoreys = GROUND_ALONE, level: Level = 0, open: ReadonlyMap<House, Level> = allOpenTo(level, storeys)) {
    this.storeys = storeys;
    this.level = level;
    this.open = open;
    this.floors = housesIn(storeys).flatMap((house) => house.floors.map((floor) => ({ floor, shown: this.openTo(floor) ?? Math.min(0, level) })));
    this.raised = this.floors.filter(({ floor }) => levelOf(floor.at) !== 0);
  }

  /** Whether the ground lies over what is shown. */
  get isUnderground(): boolean {
    return this.level < 0;
  }

  /** The storey that the house with this floor is open to; null for one that is shown whole. */
  openTo(floor: Footprint): Level | null {
    for (const [house, level] of this.open) if (house.floors.some((own) => isOver(own, floor))) return level;
    return null;
  }

  /** Whether something here is in view: neither over a floor that isn't shown nor under one that is. On stairs one is seen from the floors at both their ends. */
  readonly shows = (at: Point): boolean => {
    const height = heightOf(at);
    const isHidden = (floor: number, level: Level, shown: Level) => (level > shown ? height > floor - A_HAIR : height < floor - STOREY + A_HAIR);
    return !isHidden(0, 0, this.level) && !this.raised.some(({ floor, shown }) => isHidden(heightOf(floor.at), levelOf(floor.at), shown) && covers(floor, at));
  };

  /** How many floors over the one shown something is that is in a house but not in view, or under it if less than none; none for whatever is in view or in no house. */
  floorsUp(at: Point): number {
    if (this.shows(at)) return 0;
    const here = this.floors.find(({ floor, shown }) => levelOf(floor.at) === shown && covers(floor, at));
    return here ? levelOf(at) - here.shown : 0;
  }

  /** Those of these that are in view. */
  among<T extends Point>(all: readonly T[]): readonly T[] {
    return this.raised.length === 0 ? all : all.filter(this.shows);
  }

  /** Those fighters who are in view. */
  amongFighters(fighters: readonly FighterShown[]): readonly FighterShown[] {
    return this.raised.length === 0 ? fighters : fighters.filter(({ at }) => this.shows(at));
  }

  /** How much higher the stairs that a spot is on get with each metre over the board, across it and along it: nothing off them. */
  riseAt(at: Point): Point {
    return riseAt(this.storeys.stairs, at);
  }

  /** How far stairs that a spot is on go to either side of their middle; without end off them. */
  sidesAt(at: Point): number {
    const flight = flightAt(this.storeys.stairs, at);
    return flight ? flight.width / 2 : Infinity;
  }

  /** The spot in view that a look first comes to: on stairs, on the floor shown, or else on the ground beside the houses. */
  met(look: Look): Point | null {
    const { stairs } = this.storeys;
    const onStairs = stairs.flatMap((flight) => meet(look, (at) => slopeOver(flight, at), flight) ?? []).filter(({ at }) => this.shows(at));
    const onFloors = this.floors.filter(({ floor, shown }) => levelOf(floor.at) === shown).flatMap(({ floor }) => meet(look, () => heightOf(floor.at), floor) ?? []).toSorted(nearer);
    const solid = onFloors.filter(({ at }) => !isStairwell(this.storeys, levelOf(at), at));
    const [first] = [...onStairs, ...solid].toSorted(nearer);
    // Through a stairwell that shows no stairs, the edge of the floor is meant.
    const met = first ?? onFloors[0] ?? meet(look, () => 0, null);
    return met && this.shows(met.at) ? met.at : null;
  }
}

const nearer = (one: Met, other: Met): number => one.steps - other.steps;

/** All houses that have this storey, open to it. */
const allOpenTo = (level: Level, storeys: HouseStoreys): ReadonlyMap<House, Level> => new Map(housesIn(storeys).filter(({ levels }) => levels.includes(level)).map((house) => [house, level]));

/** The spot over the board where a look comes down to this height; null for one that never does. */
export function spotAsHigh(look: Look, height: number): Point | null {
  const met = meet(look, () => height, null);
  return met && { x: met.at.x, z: met.at.z };
}

/** Where a look comes down to what lies this high, within this ground if there is any. It lies level or slopes evenly. */
function meet({ from, step }: Look, heightAt: (at: Point) => number, within: Footprint | null): Met | null {
  const over = (at: InTheAir) => at.y - heightAt(at);
  const sinks = over(from) - over({ x: from.x + step.x, y: from.y + step.y, z: from.z + step.z });
  if (sinks <= 0) return null;
  const steps = over(from) / sinks;
  const at = { x: from.x + step.x * steps, z: from.z + step.z * steps };
  return steps < 0 || (within && !covers(within, at)) ? null : { at: atHeight(at, heightAt(at)), steps };
}

/** What is in view of a board where nothing but the ground is. */
export const GROUND_IN_VIEW = new StoreysInView();
