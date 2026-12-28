import { describe, expect, it } from "vitest";
import { alongTheFence, CEMETERY_END, CEMETERY_GATE, graveOf, hasOwnGrave, headOf, layCemetery, markerOf } from "../../../../src/presentation/camp/road/cemetery";
import { distanceTo } from "../../../../src/presentation/battle/room/lines";
import type { GroundPoint } from "../../../../src/presentation/camp/road/ground";
import { inStream, layRoad, pastFoot } from "../../../../src/presentation/camp/road/roadPlan";

/** The room a grave takes on either side of its middle, and from it to its head and its foot, in metres. */
const ROOM = { aside: 0.56, head: 1.41, foot: 1.4 };
/** Graves whose middles are nearer than this to the same line are in one row, in metres. */
const SAME_ROW = 0.3;
const apart = (a: GroundPoint, b: GroundPoint) => ({ across: Math.abs(a.x - b.x), along: Math.abs(a.z - b.z) });
/** So many dead that every place is taken. */
const FULL = Array.from({ length: 1000 }, (_, dead) => dead).find((dead) => layCemetery(dead).next === null) ?? Number.NaN;
const edgesOf = ({ fence }: ReturnType<typeof layCemetery>) => ({ left: Math.min(...fence.map(({ x }) => x)), right: Math.max(...fence.map(({ x }) => x)), front: Math.min(...fence.map(({ z }) => z)), back: Math.max(...fence.map(({ z }) => z)) });

describe("the cemetery", () => {
  it("has room for dozens, each in a grave of their own", () => {
    expect(FULL).toBeGreaterThan(55);
    expect(layCemetery(FULL).graves).toHaveLength(FULL);
    expect([hasOwnGrave(FULL - 1), hasOwnGrave(FULL)]).toEqual([true, false]);
  });

  it("is filled from its back toward the viewer, each row from its middle outward, and lies in the middle of its fence", () => {
    const inYard = Array.from({ length: FULL }, (_, dead) => dead).filter((dead) => edgesOf(layCemetery(dead)).left === edgesOf(layCemetery(0)).left).map(graveOf);
    const { left, right, back } = edgesOf(layCemetery(0));
    const middle = (left + right) / 2;
    const rows = inYard.reduce<GroundPoint[][]>((made, grave) => {
      const row = made.at(-1);
      if (row?.[0] && Math.abs(row[0].z - grave.z) < SAME_ROW) row.push(grave);
      else made.push([grave]);
      return made;
    }, []);
    expect(rows.length).toBeGreaterThan(2);
    // No other row would fit in behind it.
    expect(back - rows[0]![0]!.z).toBeLessThan(2 * ROOM.foot);
    for (const [index, row] of rows.entries()) {
      if (index > 0) expect(row[0]!.z).toBeLessThan(rows[index - 1]![0]!.z - 2 * ROOM.foot);
      const off = row.map(({ x }) => Math.abs(x - middle));
      expect(off[0]).toBeLessThan(0.1);
      for (const [nth, far] of off.entries()) if (nth > 0) expect(far).toBeGreaterThan(off[nth - 1]! - 0.1);
      expect(row.reduce((sum, { x }) => sum + x, 0) / row.length).toBeCloseTo(middle, 1);
    }
  });

  it.each([0, 1, 19, 20, 45, 1000])("with %i dead, holds them all inside its fence", (dead) => {
    const cemetery = layCemetery(dead);
    const { left, right, front, back } = edgesOf(cemetery);
    for (const { x, z } of [...cemetery.graves, ...(cemetery.next ? [cemetery.next] : [])]) {
      expect(x - ROOM.aside).toBeGreaterThan(left);
      expect(x + ROOM.aside).toBeLessThan(right);
      expect(z - ROOM.foot).toBeGreaterThan(front - 0.15);
      expect(z + ROOM.head).toBeLessThan(back + 0.15);
      expect(Math.hypot(x - CEMETERY_GATE.x, z - CEMETERY_GATE.z)).toBeGreaterThan(2);
    }
  });

  it("has places along its fence, outside it, for those who see somebody buried: all looking in, clear of its gate and of each other", () => {
    const { right, front, back } = edgesOf(layCemetery(0));
    const places = alongTheFence(1.2);
    expect(places.length).toBeGreaterThan(9);
    expect(places[0]!.x).toBe(Math.min(...places.map(({ x }) => x)));
    for (const [index, { x, z, turn }] of places.entries()) {
      expect(x).toBeGreaterThan(right + 0.5);
      expect([z > front, z < back, turn]).toEqual([true, true, -90]);
      expect(Math.hypot(x - CEMETERY_GATE.x, z - CEMETERY_GATE.z)).toBeGreaterThan(2);
      for (const other of places.slice(index + 1)) expect(Math.hypot(x - other.x, z - other.z)).toBeGreaterThan(1.19);
    }
  });

  it("fences in more ground only once the last of it is full, and never moves anybody", () => {
    const widths = Array.from({ length: FULL + 1 }, (_, dead) => edgesOf(layCemetery(dead)).left);
    expect(new Set(widths).size).toBe(3);
    expect(widths).toEqual([...widths].sort((a, b) => b - a));
    expect(layCemetery(50).graves.slice(0, 5)).toEqual(layCemetery(5).graves);
    expect(layCemetery(5).next).toEqual(graveOf(5));
    expect(layCemetery(50).newest.x).toBeLessThan(layCemetery(5).newest.x);
  });

  it("has whoever comes once it is full lie close beside somebody, not on them", () => {
    const { across, along } = apart(graveOf(FULL), graveOf(0));
    expect(across).toBeGreaterThan(0.1);
    expect(Math.hypot(across, along)).toBeLessThan(1);
  });

  it("is open at the gate and by a way at its back, however far it has grown, and closed all round but for that", () => {
    for (const dead of [0, FULL]) {
      const { fence, walls } = layCemetery(dead);
      const { left, right, front, back } = edgesOf({ ...layCemetery(dead), fence });
      const sides = (["x", "z"] as const).flatMap((axis) => {
        const [from, to, edges] = axis === "x" ? [left, right, [front, back]] : [front, back, [left, right]];
        return edges.flatMap((edge) => Array.from({ length: Math.floor((to - from) / 0.25) }, (_, step): GroundPoint => (axis === "x" ? { x: from + step * 0.25, z: edge } : { x: edge, z: from + step * 0.25 })));
      });
      const open = sides.filter((at) => walls.every(({ from, to }) => distanceTo({ from, to }, at) > 0.05));
      const [atBack, atGate] = [open.filter(({ z }) => Math.abs(z - back) < 0.05), open.filter(({ z }) => Math.abs(z - back) >= 0.05)];
      for (const at of atGate) expect(Math.hypot(at.x - CEMETERY_GATE.x, at.z - CEMETERY_GATE.z)).toBeLessThan(2.5);
      // Wide enough for somebody with a cross on their shoulder, and no wider than a length of the fence.
      const wide = Math.max(...atBack.map(({ x }) => x)) - Math.min(...atBack.map(({ x }) => x));
      expect(wide).toBeGreaterThan(1.5);
      expect(wide).toBeLessThan(3);
      for (const { x, z } of fence) expect(walls.some(({ from, to }) => distanceTo({ from, to }, { x, z }) < 0.05)).toBe(true);
    }
  });

  it("has a gravestone stand at the head of its grave, off whoever comes to the foot of the one behind", () => {
    for (const grave of layCemetery(FULL).graves) {
      const head = headOf(grave);
      expect(head.z).toBeGreaterThan(grave.z + 0.7);
      expect(Math.hypot(head.x - grave.x, head.z - grave.z)).toBeLessThan(ROOM.head);
    }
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
