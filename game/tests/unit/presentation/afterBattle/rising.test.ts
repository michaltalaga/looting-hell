import { describe, expect, it } from "vitest";
import type { Fate } from "../../../../src/application/view/viewModel";
import { risen, stirring } from "../../../../src/presentation/afterBattle/rising";

const LONG_AFTER = 10;
const FATES: readonly Fate[] = ["dead", "scarred", "wounded", "recovered"];

describe("rising after a battle", () => {
  it("leaves the dead on the ground, has the wounded sit up and the others get to their feet", () => {
    const [dead, scarred, wounded, recovered] = FATES.map((fate) => risen(fate, LONG_AFTER, 0)) as [number, number, number, number];
    expect(dead).toBe(0);
    expect(wounded).toBeGreaterThan(0);
    expect(wounded).toBeLessThan(scarred);
    expect([scarred, recovered]).toEqual([1, 1]);
  });

  it("goes on from where they had stirred to, without a jump, and never past where it leads", () => {
    const from = stirring(0.4);
    expect(from).toBeGreaterThan(0);
    for (const fate of FATES) {
      expect(risen(fate, 0, from)).toBe(from);
      const steps = Array.from({ length: 60 }, (_, step) => risen(fate, step / 20, from));
      const jumps = steps.slice(1).map((step, index) => Math.abs(step - (steps[index] ?? 0)));
      expect(Math.max(...jumps)).toBeLessThan(0.05);
      expect(steps.at(-1)).toBe(risen(fate, LONG_AFTER, from));
    }
  });

  it("stirs far less than anybody who lives rises, so that it tells nothing", () => {
    const most = Math.max(...Array.from({ length: 100 }, (_, step) => stirring(step / 20)));
    expect(most).toBeLessThan(risen("wounded", LONG_AFTER, 0) / 2);
  });
});
