import { describe, expect, it } from "vitest";
import { Steps } from "../../../../src/presentation/muster/steps";

const HOME = { x: 0, z: 5, turn: 0 };
/** Nearer to whoever watches, facing them all the same. */
const FORWARD = { x: 0, z: 2, turn: 0 };
const FRAME = 0.05;

/** Every frame of a walk until they stand, or for longer than any takes. */
function walk(steps: Steps, to: typeof HOME) {
  const frames: { readonly z: number; readonly turn: number; readonly walked: number | null }[] = [];
  for (let frame = 0; frame < 200; frame += 1) {
    steps.toward(to, FRAME);
    frames.push({ z: steps.at.z, turn: steps.at.turn, walked: steps.walked });
    if (steps.walked === null && steps.at.turn === to.turn) break;
  }
  return frames;
}

describe("stepping from one place to another", () => {
  it("gets there on foot, a little at a time, and then stands", () => {
    const steps = new Steps(HOME);
    const frames = walk(steps, FORWARD);
    expect(steps.at).toMatchObject(FORWARD);
    expect(steps.walked).toBeNull();
    const on = frames.map(({ z }, index) => (index === 0 ? HOME.z : frames[index - 1]!.z) - z);
    expect(Math.min(...on)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...on)).toBeLessThan(0.2);
    expect(Math.max(...frames.map(({ walked }) => walked ?? 0))).toBeCloseTo(HOME.z - FORWARD.z, 1);
  });

  it("turns round to go back, never walking backwards, and faces the viewer again there", () => {
    const steps = new Steps(FORWARD);
    const frames = walk(steps, HOME);
    expect(frames.some(({ turn }) => Math.abs(Math.cos((turn * Math.PI) / 180) + 1) < 0.01)).toBe(true);
    expect(frames[0]!.z).toBeCloseTo(FORWARD.z);
    expect(steps.at.z).toBeCloseTo(HOME.z);
    expect(Math.cos((steps.at.turn * Math.PI) / 180)).toBeCloseTo(1);
  });

  it("turns round halfway when they are sent the other way", () => {
    const steps = new Steps(HOME);
    for (let frame = 0; frame < 15; frame += 1) steps.toward(FORWARD, FRAME);
    const halfway = steps.at.z;
    expect(halfway).toBeLessThan(HOME.z);
    walk(steps, HOME);
    expect(steps.at.z).toBeCloseTo(HOME.z);
  });

  it("is put somewhere at once, standing", () => {
    const steps = new Steps(HOME);
    steps.toward(FORWARD, FRAME);
    steps.put(FORWARD);
    expect(steps.at).toBe(FORWARD);
    expect(steps.walked).toBeNull();
  });
});
