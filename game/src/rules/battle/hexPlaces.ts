import type { Board } from "../../domain/battle/board";
import type { Footprint } from "../../domain/battle/footprint";
import { covers, spotOf } from "../../domain/battle/footprint";
import type { Point } from "../../domain/battle/point";
import { atHeight, heightOf } from "../../domain/battle/point";
import type { Level, Stairs } from "../../domain/battle/storeys";
import { A_HAIR, endsOf, floorHeight, heightOn, levelOf, STOREY } from "../../domain/battle/storeys";
import type { HexGround } from "./hexGround";
import { NO_HEX } from "./hexGround";
import type { Axial, HexLattice } from "./hexLattice";
import { HEX_ACROSS } from "./hexLattice";

/** The floors and stairs of a board's houses; a board without any is all ground. */
export type Storeys = Partial<Pick<Board, "floors" | "stairs">>;

/** A hex on stairs, which is a cell to itself, whichever floor it is looked at from. */
interface Step {
  readonly number: number;
  /** The number of its hex on the ground, whatever storey it is on. */
  readonly hex: number;
  readonly centre: Point;
  readonly stairs: Stairs;
}

/** A place one can go to from another, over this spot, where the way there isn't straight. */
export interface Join {
  readonly to: number;
  readonly over: Point | null;
}

const NO_JOINS: readonly Join[] = [];

/**
 * The places of a board a fighter may be in, a hex each, and a number for each: first the hexes of the ground, then those of
 * the houses' other floors, storey by storey, then those on stairs. The hexes of one storey lie right over those of the next.
 */
export class HexPlaces {
  /** How many numbers there are; not every one of them has a place. */
  readonly count: number;
  /** The numbers that have one, in their order. */
  readonly all: readonly number[];
  private readonly ground: HexGround;
  private readonly lattice: HexLattice;
  /** The storeys there are, the ground first. */
  private readonly levels: readonly Level[];
  /** How many numbers the hexes of the storeys have; from there on they are those of steps. */
  private readonly onFloors: number;
  private readonly steps: readonly Step[];
  /** 1 for each number that has a place. */
  private readonly there: Uint8Array;
  /** Where stairs join places. */
  private readonly joins: ReadonlyMap<number, readonly Join[]>;
  /** The middle of each place not on the ground, worked out once as it is first asked for: every way looks at hundreds. */
  private readonly centres: Point[] = [];

  constructor(ground: HexGround, { floors = [], stairs = [] }: Storeys) {
    const { lattice } = ground;
    this.ground = ground;
    this.lattice = lattice;
    this.levels = [...new Set([0, ...floors.map(({ at }) => levelOf(at))])];
    this.onFloors = this.levels.length * lattice.count;
    this.steps = stairs.flatMap((flight) => this.hexesOn(flight).map((step) => ({ ...step, stairs: flight }))).map((step, index) => ({ ...step, number: this.onFloors + index }));
    this.count = this.onFloors + this.steps.length;
    this.all = [...this.placesOn(floors), ...this.steps.map(({ number }) => number)];
    this.there = new Uint8Array(this.count);
    for (const number of this.all) this.there[number] = 1;
    this.joins = this.joined(stairs);
  }

  /** The place a spot is in, or null where there is none. */
  at(spot: Point): number | null {
    const hex = this.lattice.indexOf(this.lattice.axialAt(spot));
    if (hex === null) return null;
    const number = this.stepIn(hex, heightOf(spot))?.number ?? this.onLevel(hex, levelOf(spot));
    return number !== null && this.there[number] === 1 ? number : null;
  }

  centreOf(number: number): Point {
    return this.ground.centres[number] ?? (this.centres[number] ??= this.stepBy(number)?.centre ?? atHeight(this.lattice.centreOf(this.hexOf(number)), floorHeight(this.levelBy(number))));
  }

  /** The corners of a place, on stairs as high as these are there. */
  cornersOf(number: number): readonly Point[] {
    const step = this.stepBy(number);
    const corners = this.lattice.cornersOf(this.hexOf(number));
    return corners.map((corner) => atHeight(corner, step ? heightOn(step.stairs, corner) : floorHeight(this.levelBy(number))));
  }

  /** The number over this side of a place, on its own floor, where there may be no place; null past the edge of the board, and for one on stairs, which has only its joins. */
  over(number: number, side: number): number | null {
    if (this.stepBy(number)) return null;
    const hex = number % this.lattice.count;
    const next = this.ground.over(hex, side);
    return next === NO_HEX ? null : number - hex + next;
  }

  /** The numbers of the places round a spot that is in none, on its own floor: it lies over the edge of the board, where the last hexes leave notches. */
  roundSpot(spot: Point): readonly number[] {
    const hexes = this.lattice.neighboursOf(this.lattice.axialAt(spot)).flatMap((hex) => this.lattice.indexOf(hex) ?? []);
    return hexes.flatMap((hex) => this.onLevel(hex, levelOf(spot)) ?? []).filter((number) => this.there[number] === 1);
  }

  /** Where stairs lead to from a place. */
  joinsOf(number: number): readonly Join[] {
    return this.joins.get(number) ?? NO_JOINS;
  }

  /** The number of the first hex of the storey that something stands on, which all others there follow; null where there is no such storey. */
  storeyOf({ at }: Footprint): number | null {
    return this.onLevel(0, levelOf(at));
  }

  /** The places on the floors: all of the ground, and of the other storeys what lies on a floor there; but none where stairs are. */
  private placesOn(floors: readonly Footprint[]): readonly number[] {
    const { hexes } = this.ground;
    if (this.levels.length === 1 && this.steps.length === 0) return hexes;
    return this.levels.flatMap((level, storey) => {
      const here = floors.filter(({ at }) => levelOf(at) === level);
      const isFloor = (hex: number) => level === 0 || here.some((floor) => covers(floor, this.ground.centres[hex] as Point));
      return hexes.filter((hex) => isFloor(hex) && !this.stepIn(hex, floorHeight(level))).map((hex) => storey * this.lattice.count + hex);
    });
  }

  /** The hexes that stairs lie over, from their foot to their head. */
  private hexesOn(stairs: Stairs): readonly Pick<Step, "hex" | "centre">[] {
    const steps = Math.round(stairs.depth / HEX_ACROSS);
    return Array.from({ length: steps }, (_, step) => spotOf(stairs, 0, stairs.depth * ((step + 0.5) / steps - 0.5))).flatMap((spot) => {
      const axial = this.lattice.axialAt(spot);
      const hex = this.lattice.indexOf(axial);
      const centre = this.lattice.centreOf(axial);
      return hex === null ? [] : [{ hex, centre: atHeight(centre, heightOn(stairs, centre)) }];
    });
  }

  /** The steps of each stairs joined to each other, the first to the place before its foot and the last to the one beyond its head. */
  private joined(stairs: readonly Stairs[]): ReadonlyMap<number, readonly Join[]> {
    const joins = new Map<number, Join[]>();
    const join = (one: number | null, other: number | null, over: Point | null) => {
      if (one === null || other === null) return;
      for (const [from, to] of [[one, other], [other, one]] as const) joins.set(from, [...(joins.get(from) ?? []), { to, over }]);
    };
    for (const flight of stairs) {
      const steps = this.steps.filter((step) => step.stairs === flight).map(({ number }) => number);
      const { foot, head } = endsOf(flight);
      const before = spotOf(flight, 0, -(flight.depth + HEX_ACROSS) / 2);
      const beyond = atHeight(spotOf(flight, 0, (flight.depth + HEX_ACROSS) / 2), heightOf(head));
      join(this.at(before), steps[0] ?? null, foot);
      steps.slice(1).forEach((step, index) => join(steps[index] as number, step, null));
      join(steps.at(-1) ?? null, this.at(beyond), head);
    }
    return joins;
  }

  private stepBy(number: number): Step | undefined {
    return number < this.onFloors ? undefined : this.steps[number - this.onFloors];
  }

  /** The step in this hex, seen from any height between the floors it leads from and to. */
  private stepIn(hex: number, height: number): Step | undefined {
    return this.steps.find((step) => step.hex === hex && height > heightOf(step.stairs.at) - A_HAIR && height < heightOf(step.stairs.at) + STOREY + A_HAIR);
  }

  private onLevel(hex: number, level: Level): number | null {
    const storey = this.levels.indexOf(level);
    return storey < 0 ? null : storey * this.lattice.count + hex;
  }

  private levelBy(number: number): Level {
    return this.levels[Math.floor(number / this.lattice.count)] ?? 0;
  }

  private hexOf(number: number): Axial {
    return this.lattice.axialOf(this.stepBy(number)?.hex ?? number % this.lattice.count);
  }
}
