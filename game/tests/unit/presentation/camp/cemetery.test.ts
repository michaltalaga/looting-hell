import { describe, expect, it } from "vitest";
import { CEMETERY_END, CEMETERY_GATE, graveOf, layCemetery, markerOf } from "../../../../src/presentation/camp/road/cemetery";
import type { GroundPoint } from "../../../../src/presentation/camp/road/ground";
import { inStream, layRoad, pastFoot } from "../../../../src/presentation/camp/road/roadPlan";

/** The room a grave takes on either side of its middle, and from it to its head and its foot, in metres. */
const ROOM = { aside: 0.47, head: 1.06, foot: 1.24 };
const apart = (a: GroundPoint, b: GroundPoint) => ({ across: Math.abs(a.x - b.x), along: Math.abs(a.z - b.z) });
/** So many dead that every place is taken. */
const FULL = Array.from({ length: 1000 }, (_, dead) => dead).find((dead) => layCemetery(dead).open === null) ?? Number.NaN;
const edgesOf = ({ fence }: ReturnType<typeof layCemetery>) => ({ left: Math.min(...fence.map(({ x }) => x)), right: Math.max(...fence.map(({ x }) => x)), front: Math.min(...fence.map(({ z }) => z)), back: Math.max(...fence.map(({ z }) => z)) });

describe("the cemetery", () => {
  it("has room for a hundred graves that don't lie over one another", () => {
    expect(FULL).toBeGreaterThan(100);
    const { graves } = layCemetery(FULL);
    expect(graves).toHaveLength(FULL);
    for (const [index, grave] of graves.entries()) {
      for (const other of graves.slice(index + 1)) {
        const { across, along } = apart(grave, other);
        expect(across > 2 * ROOM.aside || along > ROOM.head + ROOM.foot - 0.3).toBe(true);
      }
    }
  });

  it.each([0, 1, 28, 29, 60, 1000])("with %i dead, holds them all inside its fence", (dead) => {
    const cemetery = layCemetery(dead);
    const { left, right, front, back } = edgesOf(cemetery);
    for (const { x, z } of [...cemetery.graves, ...(cemetery.open ? [cemetery.open] : [])]) {
      expect(x - ROOM.aside).toBeGreaterThan(left);
      expect(x + ROOM.aside).toBeLessThan(right);
      expect(z - ROOM.foot).toBeGreaterThan(front - 0.15);
      expect(z + ROOM.head).toBeLessThan(back + 0.15);
      expect(Math.hypot(x - CEMETERY_GATE.x, z - CEMETERY_GATE.z)).toBeGreaterThan(2);
    }
  });

  it("fences in more ground only once the last of it is full, and never moves anybody", () => {
    const widths = Array.from({ length: FULL + 1 }, (_, dead) => edgesOf(layCemetery(dead)).left);
    expect(new Set(widths).size).toBe(4);
    expect(widths).toEqual([...widths].sort((a, b) => b - a));
    expect(layCemetery(80).graves.slice(0, 5)).toEqual(layCemetery(5).graves);
    expect(layCemetery(5).open).toMatchObject({ x: expect.closeTo(graveOf(5).x, 0) as number, z: expect.closeTo(graveOf(5).z, 0) as number });
    expect(layCemetery(80).newest.x).toBeLessThan(layCemetery(5).newest.x);
  });

  it("has whoever comes once it is full lie close beside somebody, not on them", () => {
    const { across, along } = apart(graveOf(FULL), graveOf(0));
    expect(across).toBeGreaterThan(0.1);
    expect(Math.hypot(across, along)).toBeLessThan(1);
  });

  it("lies on level ground beside the stream, wherever in it one looks", () => {
    const plan = layRoad([{ id: "healer", heals: true }]);
    for (const { x, z } of layCemetery(FULL).fence) {
      expect(inStream({ x, z })).toBe(0);
      expect(pastFoot({ x, z })).toBeLessThan(0);
      expect(plan.heightAt({ x, z })).toBeCloseTo(0);
    }
    expect(pastFoot({ x: CEMETERY_END, z: 0 })).toBeLessThan(0);
  });
});

describe("what marks a grave", () => {
  const marked = (advances: number, led = false, id = "a") => markerOf({ id, led, advances });

  it("is more the more they had come to be, and the most for who led the band", () => {
    expect(["cross", "stake"]).toContain(marked(0));
    expect(marked(1)).toBe("board");
    expect(marked(8)).toBe("stone");
    expect(marked(0, true)).toBe("tomb");
  });

  it("is one of two for a newcomer, always the same for the same one", () => {
    const ids = Array.from({ length: 40 }, (_, index) => `fighter-${index}`);
    const kinds = ids.map((id) => marked(0, false, id));
    expect(new Set(kinds).size).toBe(2);
    expect(ids.map((id) => marked(0, false, id))).toEqual(kinds);
  });
});
