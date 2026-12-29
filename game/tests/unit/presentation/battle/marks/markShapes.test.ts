import { describe, expect, it } from "vitest";
import type { Point } from "../../../../../src/domain/battle/point";
import type { MarkShape } from "../../../../../src/presentation/battle/marks/markShapes";
import { areaRound, discAt, lineOver, together } from "../../../../../src/presentation/battle/marks/markShapes";

/** How far apart the spots are that somebody can stand on, in metres. */
const STEP = 0.3;

const LEVEL = { x: 0, z: 0 };

const spotsIn = (across: number, along: number, at: Point = { x: 5, z: 5 }): Point[] => Array.from({ length: across * along }, (_, index) => ({ ...at, x: at.x + (index % across) * STEP, z: at.z + Math.floor(index / across) * STEP }));

const cornerOf = ({ positions }: MarkShape, index: number) => ({ x: positions[index * 3]!, y: positions[index * 3 + 1]!, z: positions[index * 3 + 2]! });

/** How far inside its edge a shape says this spot lies; null where it isn't at all. */
function insideAt(shape: MarkShape, { x, z }: Point): number | null {
  for (let first = 0; first < shape.indices.length; first += 3) {
    const [one, two, three] = shape.indices.slice(first, first + 3) as [number, number, number];
    const [a, b, c] = [cornerOf(shape, one), cornerOf(shape, two), cornerOf(shape, three)];
    const whole = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z);
    if (whole === 0) continue;
    const ofA = ((b.z - c.z) * (x - c.x) + (c.x - b.x) * (z - c.z)) / whole;
    const ofB = ((c.z - a.z) * (x - c.x) + (a.x - c.x) * (z - c.z)) / whole;
    const ofC = 1 - ofA - ofB;
    if (Math.min(ofA, ofB, ofC) >= -1e-6) return ofA * shape.inside[one]! + ofB * shape.inside[two]! + ofC * shape.inside[three]!;
  }
  return null;
}

const isInside = (shape: MarkShape, at: Point) => (insideAt(shape, at) ?? -1) > 0;

describe("an area marked on the ground", () => {
  it("is one, with no gaps between the spots it is made of, and ends a little outside them", () => {
    const area = areaRound(spotsIn(10, 10));
    for (let x = 5; x < 7.7; x += 0.07) for (let z = 5; z < 7.7; z += 0.07) expect(isInside(area, { x, z })).toBe(true);
    for (const outside of [{ x: 4.4, z: 6 }, { x: 8.4, z: 6 }, { x: 6, z: 4.4 }, { x: 6, z: 8.4 }]) expect(isInside(area, outside)).toBe(false);
  });

  it("leaves out what lies between spots too far apart", () => {
    const area = areaRound([...spotsIn(4, 4), ...spotsIn(4, 4, { x: 9, z: 5 })]);
    expect([5.5, 7.5, 9.5].map((x) => isInside(area, { x, z: 5.5 }))).toEqual([true, false, true]);
  });

  it("holds still where it doesn't change as it grows elsewhere", () => {
    const [small, large] = [areaRound(spotsIn(6, 6)), areaRound([...spotsIn(6, 6), ...spotsIn(20, 6, { x: 5.1, z: 11.2 })])];
    for (let along = 0; along < 1.5; along += 0.1) {
      const at = { x: 4.7, z: 5 + along };
      expect(insideAt(large, at)).toBeCloseTo(insideAt(small, at)!, 4);
    }
  });

  it("lies over the ground of each of its floors, with nothing stretched from one to the other", () => {
    const area = areaRound([...spotsIn(5, 5), ...spotsIn(5, 5, { x: 6.5, z: 5, y: 3 })]);
    const heights = new Set(area.indices.map((index) => Math.floor(cornerOf(area, index).y)));
    expect(heights).toEqual(new Set([0, 3]));
    for (let first = 0; first < area.indices.length; first += 3) {
      const [low, , high] = area.indices.slice(first, first + 3).map((index) => cornerOf(area, index).y).toSorted((one, other) => one - other);
      expect(high! - low!).toBeLessThan(0.5);
    }
  });

  it("takes few triangles for wide open ground", () => {
    const spots = spotsIn(60, 60);
    expect(areaRound(spots).indices.length / 3).toBeLessThan(spots.length);
  });

  it("is as round as the circle it lies in, though its spots stand in rows, and no more than its spots make of that", () => {
    const [at, metres] = [{ x: 7, z: 7 }, 1.5];
    const within = spotsIn(20, 20, { x: 4, z: 4 }).filter((spot) => Math.hypot(spot.x - at.x, spot.z - at.z) <= metres);
    const atEdge = (area: MarkShape, off: number) => Array.from({ length: 24 }, (_, turn) => isInside(area, { x: at.x + Math.cos((turn * Math.PI) / 12) * off, z: at.z + Math.sin((turn * Math.PI) / 12) * off }));
    const round = areaRound(within, [{ at, metres }]);
    expect([new Set(atEdge(round, metres - 0.15)), new Set(atEdge(round, metres + 0.05))]).toEqual([new Set([true]), new Set([false])]);
    expect(isInside(areaRound(within.filter(({ x }) => x < 7), [{ at, metres }]), { x: 8, z: 7 })).toBe(false);
  });

  it("is nothing round no spots", () => expect(areaRound([]).indices).toEqual([]));
});

describe("a round spot", () => {
  it("is as far inside its edge in the middle as it is wide, and leans as stairs do", () => {
    const disc = discAt({ x: 2, z: 3, y: 1 }, { x: 0, z: 0.5 }, 0.4);
    expect(insideAt(disc, { x: 2, z: 3 })).toBeCloseTo(0.4);
    expect(insideAt(disc, { x: 2.5, z: 3 })).toBeNull();
    const heights = disc.inside.map((_, index) => cornerOf(disc, index));
    for (const { y, z } of heights) expect(y - heights[0]!.y).toBeCloseTo((z - 3) * 0.5);
  });
});

describe("a line over a way", () => {
  const way = [{ x: 0, z: 0 }, { x: 3, z: 0 }, { x: 3, z: 4 }];

  it("goes round its bends, without the ends left out", () => {
    const line = lineOver(way, { first: 0.5, last: 1 });
    expect([{ x: 0.3, z: 0 }, { x: 0.7, z: 0 }, { x: 3, z: 2 }, { x: 3, z: 2.9 }, { x: 3, z: 3.2 }].map((at) => insideAt(line, at) !== null)).toEqual([false, true, true, true, false]);
  });

  it("is nothing for a way shorter than what is left out", () => {
    expect(lineOver(way.slice(0, 2), { first: 2, last: 2 }).indices).toEqual([]);
  });

  it("goes with others in one shape", () => {
    const both = together([lineOver(way, { first: 0, last: 0 }), discAt({ x: 8, z: 8 }, LEVEL, 0.4)]);
    expect([{ x: 1, z: 0 }, { x: 8, z: 8 }].every((at) => insideAt(both, at) !== null)).toBe(true);
  });
});
