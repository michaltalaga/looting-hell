import type { Footprint } from "../../domain/battle/footprint";
import { passesWithin } from "../../domain/battle/footprint";
import type { Point } from "../../domain/battle/point";
import { atHeight } from "../../domain/battle/point";
import type { Axial } from "./hexLattice";
import { HEX_ACROSS, HEX_SIZE, HexLattice, SIDES } from "./hexLattice";

/** A step from one hex to the next comes no nearer than this to something standing between them, in metres: turned sideways, a fighter just gets by. */
const PAST_THINGS = 0.2;
/** What there is past the edge of the board. */
export const NO_HEX = -1;

/** How much ground there is. */
interface Size {
  readonly width: number;
  readonly depth: number;
}

/** What something standing on a storey takes of its hexes. */
interface Taken {
  /** The hexes nobody can stand in the middle of any more. */
  readonly closed: readonly number[];
  /** The steps that would go into its end or its corner, by their numbers (`stepOver`), each there and back. */
  readonly barred: readonly number[];
}

/**
 * The hexes of every board of one size, whatever stands there. All that can be said of them once is: while a board is made, its grid
 * is asked for anew with every piece put down on it, and what stood there before takes the same hexes as ever.
 */
export class HexGround {
  readonly lattice: HexLattice;
  /** How far it is from one to the next, in metres. */
  readonly across: number;
  /** Their numbers, from 0 on. */
  readonly hexes: readonly number[];
  /** The middle of each hex. */
  readonly centres: readonly Point[];
  private readonly size: Size;
  /** The hexes over the sides of each, `SIDES` for each in their order, all in one row: `NO_HEX` past the edge of the board. */
  private readonly beyond: Int32Array;
  private readonly known = new WeakMap<Footprint, Taken>();

  /** `hexSize`: how large its hexes are, where not as large as fighters need them (`HEX_SIZE`). */
  constructor({ width, depth }: Size, hexSize = HEX_SIZE) {
    this.size = { width, depth };
    this.lattice = new HexLattice(this.size, hexSize);
    this.across = (hexSize / HEX_SIZE) * HEX_ACROSS;
    this.hexes = Array.from({ length: this.lattice.count }, (_, hex) => hex);
    const axials = this.hexes.map((hex) => this.lattice.axialOf(hex));
    this.centres = axials.map((hex) => this.lattice.centreOf(hex));
    this.beyond = Int32Array.from(axials.flatMap((hex) => this.lattice.neighboursOf(hex).map((next) => this.lattice.indexOf(next) ?? NO_HEX)));
  }

  isAsLargeAs({ width, depth }: Size): boolean {
    return this.size.width === width && this.size.depth === depth;
  }

  /** The hex over this side of another, or `NO_HEX`. */
  over(hex: number, side: number): number {
    return this.beyond[stepOver(hex, side)] as number;
  }

  /** What something standing here takes, on whichever storey it stands. */
  takenBy(footing: Footprint): Taken {
    const known = this.known.get(footing);
    if (known) return known;
    const flat = { ...footing, at: atHeight(footing.at, 0) };
    const taken = { closed: this.onBoard(this.lattice.under(flat)), barred: this.onBoard(this.lattice.beside(flat)).flatMap((hex) => this.stepsInto(flat, hex)) };
    this.known.set(footing, taken);
    return taken;
  }

  private onBoard(hexes: readonly Axial[]): readonly number[] {
    return hexes.flatMap((hex) => this.lattice.indexOf(hex) ?? []);
  }

  private stepsInto(footing: Footprint, hex: number): readonly number[] {
    return Array.from({ length: SIDES }, (_, side) => ({ side, next: this.over(hex, side) }))
      .filter(({ next }) => next !== NO_HEX && passesWithin(footing, this.centres[hex] as Point, this.centres[next] as Point, PAST_THINGS))
      .flatMap(({ side, next }) => [stepOver(hex, side), stepOver(next, (side + SIDES / 2) % SIDES)]);
  }
}

/** The number of the step from a hex over one of its sides; the same goes for the places of a board, which are hexes on its storeys. */
export function stepOver(from: number, side: number): number {
  return from * SIDES + side;
}
