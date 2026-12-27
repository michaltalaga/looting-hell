import type { Footprint } from "../../domain/battle/footprint";
import { covers } from "../../domain/battle/footprint";
import type { BattleFighter } from "../../domain/battle/battleState";
import type { Point } from "../../domain/battle/point";
import { atHeight, heightOf } from "../../domain/battle/point";
import type { HouseStoreys, Level } from "../../domain/battle/storeys";
import { A_HAIR, flightAt, floorHeight, isStairwell, levelOf, riseAt, slopeOver, STOREY } from "../../domain/battle/storeys";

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

/** A board whose houses have no storey but the one on the ground. */
const GROUND_ALONE: HouseStoreys = { floors: [], stairs: [] };

/** What is seen of a battlefield while one storey of its houses is shown: no floor over that one, and nothing under the floors that are left. From the cellar nothing of the ground is seen. */
export class StoreysInView {
  /** The storey shown. */
  readonly level: Level;
  private readonly storeys: HouseStoreys;
  /** Every floor but the ground, which goes on everywhere. */
  private readonly raised: readonly Footprint[];

  constructor(storeys: HouseStoreys = GROUND_ALONE, level: Level = 0) {
    this.storeys = storeys;
    this.level = level;
    this.raised = storeys.floors.filter(({ at }) => levelOf(at) !== 0);
  }

  /** Whether the ground lies over what is shown. */
  get isUnderground(): boolean {
    return this.level < 0;
  }

  /** Whether something here is in view: neither over a floor that isn't shown nor under one that is. On stairs one is seen from the floors at both their ends. */
  readonly shows = (at: Point): boolean => {
    const height = heightOf(at);
    const isHidden = (floor: number, level: Level) => (level > this.level ? height > floor - A_HAIR : height < floor - STOREY + A_HAIR);
    return !isHidden(0, 0) && !this.raised.some((floor) => isHidden(heightOf(floor.at), levelOf(floor.at)) && covers(floor, at));
  };

  /** Whether something here is in a house with the storey shown, but on another of its floors. */
  hidesInside(at: Point): boolean {
    return !this.shows(at) && this.storeys.floors.some((floor) => levelOf(floor.at) === this.level && covers(floor, at));
  }

  /** Those of these that are in view. */
  among<T extends Point>(all: readonly T[]): readonly T[] {
    return this.raised.length === 0 ? all : all.filter(this.shows);
  }

  /** Those fighters who are in view. */
  amongFighters(fighters: readonly BattleFighter[]): readonly BattleFighter[] {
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
    const { floors, stairs } = this.storeys;
    const height = floorHeight(this.level);
    const onStairs = stairs.flatMap((flight) => meet(look, (at) => slopeOver(flight, at), flight) ?? []).filter(({ at }) => this.shows(at));
    const onFloors = floors.filter((floor) => levelOf(floor.at) === this.level).flatMap((floor) => meet(look, () => height, floor) ?? []);
    const solid = onFloors.filter(({ at }) => !isStairwell(this.storeys, this.level, at));
    const [first] = [...onStairs, ...solid].toSorted((one, other) => one.steps - other.steps);
    // Through a stairwell that shows no stairs, the edge of the floor is meant.
    const met = first ?? onFloors[0] ?? meet(look, () => 0, null);
    return met && this.shows(met.at) ? met.at : null;
  }
}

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
