import { describe, expect, it } from "vitest";
import type { QuarterTurns } from "../../../../../src/domain/battle/board";
import type { Point } from "../../../../../src/domain/battle/point";
import type { PropLiquid } from "../../../../../src/domain/model/battlefield";
import type { LiquidPiece } from "../../../../../src/presentation/battle/babylon/liquid/groundBodies";
import { poolOf, streamsOf } from "../../../../../src/presentation/battle/babylon/liquid/groundBodies";
import { propOf } from "../../../support/battleFixtures";

const STREAM: PropLiquid = { kind: "blood", form: "stream", width: 4, depth: 2.6, height: 0 };
const SPRING: PropLiquid = { ...STREAM, form: "spring", depth: 1.5 };
const POOL: PropLiquid = { kind: "pitch", form: "pool", width: 3, depth: 2, height: 0, boils: true };
/** Shores and middles waver by less than this, in metres. */
const WAVERS = 0.45;

const pieceOf = (id: string, liquid: PropLiquid, at: Point, turn: QuarterTurns = 0): LiquidPiece => ({ piece: { propId: id, at, turn }, prop: propOf(id, { width: liquid.width, depth: liquid.depth + 1, height: 0.4 }, { liquids: [liquid] }), liquid });
const spring = (at: Point, turn: QuarterTurns) => pieceOf("spring", SPRING, at, turn);
const river = (x: number, z = 10, turn: QuarterTurns = 0) => pieceOf("river", STREAM, { x, z }, turn);

describe("a stream", () => {
  it("is one through all the pieces in a line, and another through those in another line", () => {
    expect(streamsOf([river(4), river(8), river(16)])).toHaveLength(1);
    expect(streamsOf([river(4), river(8, 20)])).toHaveLength(2);
    expect(streamsOf([river(4), pieceOf("other", STREAM, { x: 8, z: 10 })])).toHaveLength(1);
    expect(streamsOf([river(4), pieceOf("other", { ...STREAM, kind: "water" }, { x: 8, z: 10 })])).toHaveLength(2);
    expect(streamsOf([])).toEqual([]);
  });

  it("is deep where its pieces stand and shallow in the gaps between them, where fighters cross", () => {
    const [stream] = streamsOf([river(4), river(16)]);
    const bedAt = (x: number) => stream!.lieAt({ x, z: 10 }).bed;
    expect(bedAt(4)).toBeGreaterThan(bedAt(10) * 3);
    expect(bedAt(16)).toBeCloseTo(bedAt(4));
    expect(bedAt(10)).toBeGreaterThan(0);
  });

  it("is about as wide as its pieces say, its shores wavering, and goes on past the last piece", () => {
    const [stream] = streamsOf([river(8)]);
    const shoreAt = (x: number, z: number) => stream!.lieAt({ x, z }).shore;
    for (const x of [7, 8, 9]) {
      expect(shoreAt(x, 10)).toBeGreaterThan(STREAM.depth / 2 - WAVERS);
      expect(shoreAt(x, 10 + STREAM.depth / 2 + WAVERS)).toBeLessThan(0);
      expect(shoreAt(x, 10 - STREAM.depth / 2 - WAVERS)).toBeLessThan(0);
    }
    expect(shoreAt(30, 10)).toBeGreaterThan(0);
    expect(new Set([4, 5, 6, 7].map((x) => shoreAt(x, 10).toFixed(3))).size).toBe(4);
  });

  it("comes from beyond the board where it has no spring, and runs along its line, fastest in its middle", () => {
    const [stream] = streamsOf([river(8)]);
    expect(stream!.lieAt({ x: -5, z: 10 }).shore).toBeGreaterThan(0);
    const [middle, side] = [stream!.lieAt({ x: 8, z: 10 }).flow, stream!.lieAt({ x: 8, z: 11 }).flow];
    expect(middle.x).toBeGreaterThan(side.x);
    expect(side.x).toBeGreaterThan(0);
    expect(middle.z).toBe(0);
  });

  it("begins in its spring, as narrow as its mouth, and widens as it runs from there", () => {
    const [stream] = streamsOf([river(12), spring({ x: 4, z: 10 }, 2)]);
    const shoreAt = (x: number) => stream!.lieAt({ x, z: 10 }).shore;
    expect(shoreAt(4 - SPRING.depth)).toBeLessThan(0);
    expect(shoreAt(4)).toBeGreaterThan(0);
    expect(shoreAt(4)).toBeLessThan(SPRING.depth);
    expect(shoreAt(12)).toBeGreaterThan(shoreAt(4) + 0.2);
    expect(shoreAt(30)).toBeGreaterThan(0);
  });

  it.each([[0, "x", -1], [1, "z", 1], [2, "x", 1], [3, "z", -1]] as const)("runs out to the right of its spring, as seen from the front, when it is turned %i quarters", (turn, axis, way) => {
    const [stream] = streamsOf([spring({ x: 10, z: 10 }, turn)]);
    const off = (metres: number) => ({ x: 10, z: 10, [axis]: 10 + metres });
    expect(stream!.lieAt(off(way * 6)).shore).toBeGreaterThan(0);
    expect(stream!.lieAt(off(-way * 6)).shore).toBeLessThan(0);
    expect(Math.sign(stream!.lieAt(off(way * 6)).flow[axis])).toBe(way);
  });

  it("runs along pieces that are turned", () => {
    const [stream] = streamsOf([river(10, 6, 1), river(10, 12, 3)]);
    expect(stream!.lieAt({ x: 10, z: 9 }).shore).toBeGreaterThan(0);
    expect(stream!.lieAt({ x: 14, z: 6 }).shore).toBeLessThan(0);
    expect(stream!.lieAt({ x: 10, z: 9 }).flow).toMatchObject({ x: 0, z: expect.closeTo(1, 0) });
  });
});

describe("a pool", () => {
  it("has its shore where its size says, turned as its piece is, and turns round its middle", () => {
    const [lying, turned] = [poolOf(pieceOf("pool", POOL, { x: 5, z: 5 })), poolOf(pieceOf("pool", POOL, { x: 5, z: 5 }, 1))];
    expect(lying).toMatchObject({ kind: "pitch", boils: true });
    expect(lying.lieAt({ x: 6.5, z: 5 }).shore).toBeCloseTo(0);
    expect(lying.lieAt({ x: 5, z: 6 }).shore).toBeCloseTo(0);
    expect(turned.lieAt({ x: 6, z: 5 }).shore).toBeCloseTo(0);
    expect(lying.lieAt({ x: 5, z: 5 }).shore).toBeCloseTo(1);
    const { flow } = lying.lieAt({ x: 6, z: 5 });
    expect(flow.x).toBeCloseTo(0);
    expect(flow.z).toBeGreaterThan(0);
  });
});
