// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { SeededRandom } from "../../../../../src/infrastructure/random/seededRandom";
import type { Flake } from "../../../../../src/presentation/battle/splash/ash";
import { shakenOff, fallingAsh } from "../../../../../src/presentation/battle/splash/ash";

const SCREEN = { w: 1280, h: 720 };
const STEP = 1 / 60;

describe("the ash over a battle's splash", () => {
  const rules = fallingAsh(new SeededRandom(3), window);
  /** Moves a flake on for so many seconds, or until it is spent; whether it still is there. */
  const drift = (flake: Flake, seconds: number): boolean => {
    for (let t = 0; t < seconds; t += STEP) if (!rules.step(flake, STEP, SCREEN)) return false;
    return true;
  };

  it("fills the screen at first, and then comes down from over its top edge until it has left it below", () => {
    const first = Array.from({ length: 40 }, () => rules.spawn(SCREEN, true));
    expect(first.some(({ y }) => y > SCREEN.h / 2)).toBe(true);
    for (let i = 0; i < 40; i++) {
      const flake = rules.spawn(SCREEN, false);
      const from = flake.y;
      expect(from).toBeLessThanOrEqual(0);
      expect(drift(flake, 2)).toBe(true);
      expect(flake.y).toBeGreaterThan(from);
      expect(drift(flake, 120)).toBe(false);
    }
  });

  it("is shaken off a title every way, hangs in the air and fades", () => {
    const shaken = shakenOff(new SeededRandom(3), { x: 640, y: 300 }, 800, 60, 600);
    expect(shaken).toHaveLength(60);
    expect(shaken.some(({ vy }) => vy < 0) && shaken.some(({ vy }) => vy > 0)).toBe(true);
    for (const flake of shaken) {
      const thrown = Math.hypot(flake.vx, flake.vy);
      expect(drift(flake, 0.8)).toBe(true);
      expect(Math.hypot(flake.vx, flake.vy)).toBeLessThan(thrown);
      expect(drift(flake, 3)).toBe(false);
    }
  });
});
