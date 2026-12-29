import { describe, expect, it } from "vitest";
import { PEEL } from "../../../../../src/presentation/camp/onFoot/home/peel";
import { Vector3 } from "../../../../../src/presentation/space/vector3";
import { reliquary } from "./reliquary";

const [TOE, FEATHER, ARM] = ["toe-of-st-servatius", "feather-of-gabriel", "arm-of-st-christopher"] as const;
/** Hands reach this many of the first Reliquary's windows, and none of the second's. */
const BY_HAND = [TOE, FEATHER];

/** Mad Meg's camp with its Reliquary, and the long shovel there. */
function withShovel(still = true) {
  const camp = reliquary(still);
  const { models } = camp.stage;
  const shovels = camp.stage["shovels"];
  return {
    ...camp,
    shovels,
    names: () => models.names.filter((name) => name.startsWith("shovel ")),
    isShown: () => shovels.names.map((name) => models.isShown(name)),
    /** Where the shaft and the board are. */
    bounds: () => shovels.names.map((name) => models.boundsOf(name)!),
  };
}

describe("the long shovel relics are lifted into high windows with", () => {
  it("stands planted beside the building from the first relic on that no hand reaches, its board on its end", async () => {
    const { keep, names, bounds, isShown, house } = withShovel();
    await keep(1, BY_HAND);
    expect(names()).toEqual([]);
    await keep(1, [...BY_HAND, ARM]);
    expect(isShown()).toEqual([true, true]);
    const [shaft, board] = bounds() as [Bounds, Bounds];
    expect(shaft.max.y - shaft.min.y).toBeCloseTo(PEEL.long, 1);
    expect(board.max.y).toBeCloseTo(shaft.max.y, 1);
    expect(isIn(house(), Vector3.Center(shaft.min, shaft.max))).toBe(false);
    await keep(2, [TOE]);
    expect(isShown()).toEqual([true, true]);
  });

  it("isn't there while somebody bears it, but its place is kept free", async () => {
    const { shovels, keep, isShown } = withShovel();
    await keep(2, [TOE]);
    shovels.bear("reliquary");
    expect(isShown()).toEqual([false, false]);
    expect(shovels.names).toHaveLength(2);
    shovels.bear(null);
    expect(isShown()).toEqual([true, true]);
  });

  it("goes with the building, and stays where it is while that goes up a level", async () => {
    const { stage, keep, names, isShown } = withShovel(false);
    await keep(0, []);
    await keep(1, [...BY_HAND, ARM]);
    for (let looks = 0; stage.sites.busy && looks < 600; looks += 1) stage.update(0.1, 1, true);
    await keep(1, [...BY_HAND, ARM]);
    expect(isShown()).toEqual([true, true]);
    await keep(2, [...BY_HAND, ARM]);
    expect(stage.sites.busy).toBe(true);
    expect(isShown()).toEqual([true, true]);
    const { keep: tornDown, names: left } = withShovel();
    await tornDown(2, [TOE]);
    await tornDown(0, []);
    expect(left()).toEqual([]);
    expect(names()).toHaveLength(2);
  });
});

interface Bounds {
  readonly min: Vector3;
  readonly max: Vector3;
}

const isIn = ({ min, max }: Bounds, at: Vector3): boolean => (["x", "z"] as const).every((axis) => at[axis] > min[axis] && at[axis] < max[axis]);
