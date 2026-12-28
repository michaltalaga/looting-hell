import type { Footprint } from "../../domain/battle/footprint";
import { spotOf } from "../../domain/battle/footprint";
import type { Point } from "../../domain/battle/point";
import type { Seating } from "../../domain/battle/ports/seating";
import type { Axial, HexLattice } from "./hexLattice";
import { HEX_SIZE } from "./hexLattice";

/** The sides of hexes run six ways, so a thing turned any of these fits them alike. */
const TURNS = [0, 60, 120, 180, 240, 300];
const HEX_AREA = 1.5 * Math.sqrt(3) * HEX_SIZE ** 2;
/** How much worse a square metre that reaches into an open hex is than one of a closed hex that stands empty. */
const SPILL_WEIGHT = 2;
/** How finely the ground under a thing is shared out among hexes: a spot at most every this many metres, and at least so many a side. */
const SPOT_EVERY = 0.1;
const FEWEST_SPOTS = 3;
/** How much worse than the best a place may fit and still count as good: less than anyone sees. */
const AS_GOOD = 0.05;
/** How much worse than the best a place may fit and still do where nothing better is free, in square metres: half a hex standing empty. */
const STILL_DOES = HEX_AREA / 2;

/** Fits things into hexes: on the middle of one, or between two or three of them. */
export class HexSeating implements Seating {
  readonly turns = TURNS;
  readonly cellRadius = (Math.sqrt(3) / 2) * HEX_SIZE;
  private readonly lattice: HexLattice;
  /** How well a ground of each size, turned each way, fits at each place of a hex: the same for every hex. */
  private readonly fits = new Map<string, readonly number[]>();

  constructor(lattice: HexLattice) {
    this.lattice = lattice;
  }

  middleNear(at: Point): Point {
    return this.lattice.centreOf(this.lattice.axialAt(at));
  }

  seats(footing: Footprint): readonly Footprint[] {
    const seats = this.placesIn(this.lattice.axialAt(footing.at)).map((at) => ({ ...footing, at }));
    const misfits = this.misfitsOf(footing, seats);
    const best = Math.min(...misfits);
    const away = ({ at }: Footprint) => Math.hypot(at.x - footing.at.x, at.z - footing.at.z);
    const tried = seats.map((seat, place) => ({ seat, misfit: misfits[place] as number, away: away(seat) })).filter(({ misfit }) => misfit <= best + STILL_DOES);
    const isGood = ({ misfit }: { readonly misfit: number }) => misfit <= best + AS_GOOD;
    const nearest = tried.filter(isGood).toSorted((one, other) => one.away - other.away);
    const nextBest = tried.filter((one) => !isGood(one)).toSorted((one, other) => one.misfit - other.misfit);
    return [...nearest, ...nextBest].map(({ seat }) => seat);
  }

  seatsJoining(ground: Footprint, openings: readonly Footprint[]): readonly Footprint[] {
    const away = ({ at }: Footprint) => Math.hypot(at.x - ground.at.x, at.z - ground.at.z);
    const joins = ({ at }: Footprint) => openings.every((opening) => this.lattice.joinsAt({ ...opening, at: { x: opening.at.x + at.x - ground.at.x, z: opening.at.z + at.z - ground.at.z } }));
    return this.placesIn(this.lattice.axialAt(ground.at)).map((at) => ({ ...ground, at })).filter(joins).toSorted((one, other) => away(one) - away(other));
  }

  /** The middle of a hex, then the middles of its sides, then its corners: where a thing stands on one hex, or evenly on two or three. */
  private placesIn(hex: Axial): readonly Point[] {
    const corners = this.lattice.cornersOf(hex);
    const sides = corners.map((corner, index) => {
      const next = corners[(index + 1) % corners.length] as Point;
      return { x: (corner.x + next.x) / 2, z: (corner.z + next.z) / 2 };
    });
    return [this.lattice.centreOf(hex), ...sides, ...corners];
  }

  private misfitsOf({ width, depth, turn }: Footprint, seats: readonly Footprint[]): readonly number[] {
    const kind = `${width} by ${depth} at ${turn}`;
    const known = this.fits.get(kind) ?? seats.map((seat) => this.misfitOf(seat));
    this.fits.set(kind, known);
    return known;
  }

  /** How badly a thing standing here fits: the ground its hexes have to spare, and what of it lies in hexes that stay open. One that would close no hex doesn't fit at all. */
  private misfitOf(footing: Footprint): number {
    const closed = this.lattice.under(footing);
    if (closed.length === 0) return Number.POSITIVE_INFINITY;
    const area = footing.width * footing.depth;
    const inside = area * this.shareIn(closed, footing);
    return closed.length * HEX_AREA - inside + SPILL_WEIGHT * (area - inside);
  }

  /** How much of the ground under a thing lies in these hexes, by spots spread evenly over it. */
  private shareIn(hexes: readonly Axial[], footing: Footprint): number {
    const [across, along] = [spotsAlong(footing.width), spotsAlong(footing.depth)];
    let inside = 0;
    for (const x of across) {
      for (const z of along) {
        const { q, r } = this.lattice.axialAt(spotOf(footing, x, z));
        if (hexes.some((hex) => hex.q === q && hex.r === r)) inside += 1;
      }
    }
    return inside / (across.length * along.length);
  }
}

/** Spots spread evenly along a side of a thing, from its middle. */
function spotsAlong(length: number): readonly number[] {
  const count = Math.max(FEWEST_SPOTS, Math.ceil(length / SPOT_EVERY));
  return Array.from({ length: count }, (_, spot) => ((spot + 0.5) / count - 0.5) * length);
}
