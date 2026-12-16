import { describe, expect, it } from "vitest";
import { blastPlan } from "../../../../../src/presentation/battle/babylon/physics/bench/blastPlan.ts";

const RULE = { tearRadius: 1, throwRadius: 5, mostTorn: 1, mostThrown: 2, speed: 10, lift: 0.6 };

describe("blastPlan", () => {
  it("tears apart the nearest, throws those further off, nearest first, and spares those out of reach", () => {
    const targets = [
      { id: "far", x: 4, z: 0 },
      { id: "out", x: 6, z: 0 },
      { id: "close", x: 0, z: 0.5 },
      { id: "mid", x: 0, z: 2 },
      { id: "closer", x: 0.2, z: 0 },
    ];
    const hits = blastPlan({ x: 0, z: 0 }, targets, RULE);
    expect(hits.map((hit) => [hit.id, hit.kind])).toEqual([
      ["closer", "tear"],
      ["close", "throw"],
      ["mid", "throw"],
    ]);
  });

  it("pushes away from the blast and upwards, harder the closer", () => {
    const [near, far] = blastPlan({ x: 1, z: 1 }, [{ id: "near", x: 1, z: 3 }, { id: "far", x: -3, z: 1 }], RULE);
    expect(near!.push.z).toBeGreaterThan(0);
    expect(near!.push.x).toBeCloseTo(0);
    expect(far!.push.x).toBeLessThan(0);
    expect(near!.push.y).toBeGreaterThan(far!.push.y);
    expect(far!.push.y).toBeGreaterThan(0);
  });

  it("pushes a fighter right at the blast straight up", () => {
    const [hit] = blastPlan({ x: 0, z: 0 }, [{ id: "under", x: 0, z: 0 }], RULE);
    expect(hit!.push).toEqual({ x: 0, y: RULE.speed * RULE.lift, z: 0 });
  });
});
