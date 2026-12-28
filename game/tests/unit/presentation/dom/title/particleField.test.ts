// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import type { FieldSize, ParticleRules } from "../../../../../src/presentation/dom/title/particleField";
import { ParticleField } from "../../../../../src/presentation/dom/title/particleField";
import { ManualFrames, stubCanvases } from "./titleTestKit";

interface Dot {
  id: number;
  first: boolean;
  age: number;
  life: number;
}

/** Dots that live `life` seconds; records every step's dt and every birth. */
function dots(count: number, life: number) {
  const born: Dot[] = [];
  const steps: number[] = [];
  let next = 0;
  const rules: ParticleRules<Dot> = {
    count,
    spawn: (_size: FieldSize, first: boolean) => {
      const dot = { id: next++, first, age: 0, life };
      born.push(dot);
      return dot;
    },
    step: (dot, dt) => {
      steps.push(dt);
      dot.age += dt;
      return dot.age < dot.life;
    },
    draw: (context, dot) => context.fillRect(dot.id, 0, 1, 1),
  };
  return { rules, born, steps };
}

afterEach(() => vi.restoreAllMocks());

describe("particle field", () => {
  it("fills its crowd at the start and replaces each spent particle with a new one", () => {
    stubCanvases();
    const frames = new ManualFrames();
    const { rules, born } = dots(3, 0.1);
    const field = new ParticleField(document.createElement("canvas"), rules, frames, false);
    expect(born.filter((dot) => dot.first)).toHaveLength(3);
    frames.run(20, 16);
    expect(field.particleCount).toBe(3);
    expect(born.some((dot) => !dot.first)).toBe(true);
  });

  it("drops a burst's particles once they are spent", () => {
    stubCanvases();
    const frames = new ManualFrames();
    const { rules } = dots(0, 1);
    const field = new ParticleField(document.createElement("canvas"), rules, frames, false);
    field.burst([{ id: 9, first: false, age: 0, life: 0.05 }, { id: 10, first: false, age: 0, life: 1 }]);
    expect(field.particleCount).toBe(2);
    frames.run(6, 16);
    expect(field.particleCount).toBe(1);
  });

  it("draws every particle each frame", () => {
    const calls = stubCanvases();
    const frames = new ManualFrames();
    new ParticleField(document.createElement("canvas"), dots(4, 10).rules, frames, false);
    const before = calls();
    frames.tick();
    // One clear, then one mark per particle.
    expect(calls() - before).toBe(5);
  });

  it("moves particles at most a short step after a long pause, such as a hidden tab", () => {
    stubCanvases();
    const frames = new ManualFrames();
    const { rules, steps } = dots(1, 100);
    new ParticleField(document.createElement("canvas"), rules, frames, false);
    frames.tick(16);
    frames.tick(5000);
    expect(steps).toHaveLength(1);
    expect(steps[0]).toBeLessThanOrEqual(0.05);
  });

  it("stands still when the player asks for less motion: drawn once, no frames, no bursts", () => {
    const calls = stubCanvases();
    const frames = new ManualFrames();
    const { rules, steps } = dots(2, 1);
    const field = new ParticleField(document.createElement("canvas"), rules, frames, true);
    expect(calls()).toBeGreaterThan(0);
    expect(frames.waiting).toBe(0);
    field.burst([{ id: 5, first: false, age: 0, life: 1 }]);
    expect(field.particleCount).toBe(2);
    expect(steps).toHaveLength(0);
  });

  it("asks for no more frames once stopped", () => {
    stubCanvases();
    const frames = new ManualFrames();
    const field = new ParticleField(document.createElement("canvas"), dots(1, 1).rules, frames, false);
    field.stop();
    frames.tick();
    expect(frames.waiting).toBe(0);
  });

  it("sizes its canvas to the screen at the screen's pixel density, at most twice", () => {
    stubCanvases();
    const canvas = document.createElement("canvas");
    vi.spyOn(window, "devicePixelRatio", "get").mockReturnValue(3);
    new ParticleField(canvas, dots(0, 1).rules, new ManualFrames(), false);
    expect(canvas.width).toBe(window.innerWidth * 2);
    expect(canvas.height).toBe(window.innerHeight * 2);
  });

  it("works without a drawing context, as particles still move", () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    const frames = new ManualFrames();
    const { rules, steps } = dots(1, 10);
    new ParticleField(document.createElement("canvas"), rules, frames, false);
    frames.run(3);
    expect(steps.length).toBe(2);
  });
});
