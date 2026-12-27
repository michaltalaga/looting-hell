import { describe, expect, it } from "vitest";
import type { Footprint } from "../../../../src/domain/battle/footprint";
import type { Point } from "../../../../src/domain/battle/point";
import { HEX_ACROSS as APART, HexLattice } from "../../../../src/rules/battle/hexLattice";
import { HexSeating } from "../../../../src/rules/battle/hexSeating";

const lattice = new HexLattice({ width: 30, depth: 30 });
const seating = new HexSeating(lattice);
const MIDDLE = seating.middleNear({ x: 15, z: 15 });
/** What is as wide as two hexes and as deep as less than one. */
const TWO_HEXES = [2 * APART, 0.6 * APART] as const;

const thing = (width: number, depth: number, turn = 0, at: Point = { x: MIDDLE.x + 0.4, z: MIDDLE.z + 0.3 }): Footprint => ({ at, width, depth, turn });
const seatOf = (footing: Footprint) => seating.seats(footing)[0]!;
const away = (one: Point, other: Point) => Math.hypot(one.x - other.x, one.z - other.z);

describe("fitting things into hexes", () => {
  it("puts what a hex holds in the middle of the hex it was wanted in, and closes that one alone", () => {
    for (const turn of seating.turns) {
      for (const [width, depth] of [[0.3, 0.3], [0.9, 0.75], [1.1, 0.85]] as const) {
        const seat = seatOf(thing(width, depth, turn));
        expect(away(seat.at, MIDDLE)).toBeCloseTo(0);
        expect(lattice.under(seat)).toHaveLength(1);
      }
    }
  });

  it("puts what takes two hexes evenly between them, whichever way of the hexes it is turned", () => {
    for (const turn of [0, 60, 120]) {
      const seat = seatOf(thing(...TWO_HEXES, turn));
      expect(away(seat.at, MIDDLE)).toBeCloseTo(APART / 2);
      expect(lattice.under(seat)).toHaveLength(2);
    }
  });

  it("closes as many hexes alike however a thing is turned along them", () => {
    for (const [width, depth] of [[4, 0.5], [3, 3], [5, 4]] as const) {
      const closed = new Set(seating.turns.map((turn) => lattice.under(seatOf(thing(width, depth, turn))).length));
      expect(closed.size).toBe(1);
    }
  });

  it("gives other seats that fit as well, the nearest to where the thing was wanted first", () => {
    const wanted = thing(...TWO_HEXES);
    const seats = seating.seats(wanted);
    expect(seats.length).toBeGreaterThan(1);
    const distances = seats.map((seat) => away(seat.at, wanted.at));
    expect(distances).toEqual(distances.toSorted((one, other) => one - other));
  });

  it("leaves open the hex a thing ends right beside the room of, whichever place of the board rounds how", () => {
    // Set on the middle of a hex, it ends 0.35 m short of the middles of the two beside that.
    const width = 2 * (APART - 0.35);
    for (const q of [2, 5, 7, 11]) {
      for (const turn of seating.turns) expect(lattice.under(thing(width, 0.5, turn, lattice.centreOf({ q, r: 8 })))).toHaveLength(1);
    }
  });

  it("closes the hexes a thing comes near the middle of, and no others", () => {
    const taken = lattice.under(thing(0.2, 0.2, 0, MIDDLE));
    expect(taken.map((hex) => lattice.centreOf(hex))).toEqual([MIDDLE]);
    // A post on the side between two hexes stands in nobody's way.
    expect(lattice.under(thing(0.2, 0.2, 0, { x: MIDDLE.x + APART / 2, z: MIDDLE.z }))).toEqual([]);
  });
});
