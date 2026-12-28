import { describe, expect, it } from "vitest";
import { besideOf, turnedBetween, turnToward, wayOf } from "../../../../src/presentation/camp/road/ground";
import { CEMETERY_GATE, layCemetery } from "../../../../src/presentation/camp/road/cemetery";
import type { GroundPoint } from "../../../../src/presentation/camp/road/ground";
import { fromStream, inStream, layRoad, offRoad, pastFoot, STREAM } from "../../../../src/presentation/camp/road/roadPlan";

const BUILDINGS = ["smithy", "healer", "shrine", "tower", "stall", "tavern"].map((id) => ({ id, heals: id === "healer" }));
const plan = layRoad(BUILDINGS);
const plotOf = (id: string) => {
  const found = plan.plots.find((plot) => plot.id === id);
  if (!found) throw new Error(`No plot for ${id}`);
  return found;
};
const apart = (a: GroundPoint, b: GroundPoint) => Math.hypot(a.x - b.x, a.z - b.z);
/** How wide a building stands to each side of its plot's middle, in metres. */
const HALF_BUILDING = 3;

describe("the camp's road", () => {
  it("gives every building a plot of its own, off the road and out of the stream", () => {
    expect(plan.plots.map(({ id }) => id).toSorted()).toEqual(BUILDINGS.map(({ id }) => id).toSorted());
    for (const plot of plan.plots) {
      expect(offRoad(plan.road, plot)).toBeGreaterThan(HALF_BUILDING + 2);
      expect(inStream(plot)).toBe(0);
      for (const other of plan.plots) if (other !== plot) expect(apart(plot, other)).toBeGreaterThan(2 * HALF_BUILDING);
    }
  });

  it("puts the healer beside the gathering place, before the stream, and the rest up the hill in the order given", () => {
    expect(plotOf("healer").z).toBeLessThan(STREAM.z);
    const upTheRoad = ["smithy", "shrine", "tower", "stall", "tavern"].map((id) => plotOf(id));
    for (const [index, plot] of upTheRoad.entries()) {
      expect(plot.z).toBeGreaterThan(index === 0 ? STREAM.z : (upTheRoad[index - 1]?.z ?? 0));
      expect(Math.sign(plot.x)).toBe(index % 2 === 0 ? 1 : -1);
    }
    expect(plan.gate.z).toBeGreaterThan(upTheRoad.at(-1)?.z ?? 0);
  });

  it("lines the road alone where no building heals", () => {
    const { plots } = layRoad([{ id: "smithy", heals: false }]);
    expect(plots).toHaveLength(1);
    expect(plots[0]?.z).toBeGreaterThan(STREAM.z);
  });

  it("climbs from flat ground where the band gathers to the gate, level under each building", () => {
    expect(plan.heightAt({ x: 0, z: 0 })).toBe(0);
    expect(plan.heightAt(plan.gate)).toBeGreaterThan(10);
    for (const plot of plan.plots) {
      for (const [x, z] of [[2, 0], [-2, 0], [0, 2], [0, -2]] as const) expect(plan.heightAt({ x: plot.x + x, z: plot.z + z })).toBeCloseTo(plan.heightAt(plot), 0);
    }
  });

  it("cuts the stream's bed under the bridge", () => {
    expect(inStream(plan.bridge)).toBe(1);
    expect(plan.heightAt(plan.bridge)).toBeLessThan(-1);
  });

  it("has the stream swing away from the viewer behind the cemetery, with no step in it, and run by the road as ever", () => {
    const middleAt = (x: number) => -fromStream({ x, z: 0 });
    const { right, back } = { right: CEMETERY_GATE.x, back: Math.max(...layCemetery(0).fence.map(({ z }) => z)) };
    // A strip of dry ground between the fence and the banks, for a hut and what stands ready beside it.
    for (let x = right - 14; x < right; x += 1) for (let z = back; z < back + 3; z += 0.5) expect(inStream({ x, z }), `${x}, ${z}`).toBe(0);
    expect(middleAt(0)).toBe(STREAM.z);
    for (let x = -60; x < 60; x += 0.5) expect(Math.abs(middleAt(x + 0.5) - middleAt(x)), String(x)).toBeLessThan(1);
  });

  it("is wider on the left before the stream than up the hill and on the right", () => {
    const widthAt = (z: number) => -Array.from({ length: 100 }, (_, index) => -index).findLast((x) => pastFoot({ x, z }) < 0)!;
    expect(widthAt(0)).toBeGreaterThan(widthAt(20));
    expect(widthAt(20)).toBeGreaterThan(widthAt(60));
    expect(pastFoot({ x: 30, z: 0 })).toBeGreaterThan(0);
    expect(plan.heightAt({ x: 40, z: 0 })).toBeGreaterThan(plan.heightAt({ x: -40, z: 0 }));
  });

  it("measures how far off the road a place is across it, also past its ends", () => {
    expect(offRoad(plan.road, { x: 5, z: 0 })).toBeCloseTo(5);
    expect(offRoad(plan.road, { x: -4, z: 500 })).toBeCloseTo(4);
    expect(offRoad(plan.road, { x: 3, z: -500 })).toBeCloseTo(3);
    expect(offRoad([], { x: 2, z: 0 })).toBe(2);
  });
});

describe("ways and places on the ground", () => {
  it("faces the viewer at 0 and turns to the viewer's right", () => {
    expect(wayOf(0).z).toBeCloseTo(-1);
    expect(wayOf(90).x).toBeCloseTo(1);
    expect(turnToward({ x: 0, z: 0 }, { x: 0, z: -3 })).toBeCloseTo(0);
    expect(turnToward({ x: 0, z: 0 }, { x: 2, z: 0 })).toBeCloseTo(90);
  });

  it.each([[0, 90, 90], [350, 10, 20], [10, 350, -20], [-170, 170, -20], [90, 90, 0], [45, 765, 0]])("turns the short way round: from %i to %i it is %i degrees", (from, to, turned) => {
    expect(turnedBetween(from, to)).toBeCloseTo(turned);
  });

  it("finds a place before a thing's front, further off the larger the thing is drawn", () => {
    const facingRight = { x: 10, z: 20, turn: 90 };
    const near = besideOf(facingRight, { x: 0, out: 2, turn: 180 });
    expect(near.x).toBeCloseTo(12);
    expect(near.z).toBeCloseTo(20);
    expect(near.turn).toBe(270);
    expect(besideOf(facingRight, { x: 0, out: 2, turn: 180 }, 2).x).toBeCloseTo(14);
  });
});
