import { describe, expect, it } from "vitest";
import { buzzing } from "../../../tools/sounds/buzz";
import type { Channels } from "../../../tools/sounds/samples";
import { SAMPLE_RATE, amplitude, faded, levelled, mixed, rounded, shortened, trimmed } from "../../../tools/sounds/samples";

const HERTZ = 440;
/** A tone so many seconds long. */
const tone = (seconds: number, loud = 0.5, hertz = HERTZ): Float32Array => Float32Array.from({ length: Math.round(seconds * SAMPLE_RATE) }, (_, i) => loud * Math.sin((2 * Math.PI * hertz * i) / SAMPLE_RATE));
const silence = (seconds: number) => new Float32Array(Math.round(seconds * SAMPLE_RATE));
const joined = (...parts: readonly Float32Array[]) => Float32Array.from(parts.flatMap((part) => [...part]));
const seconds = (sound: Channels) => (sound[0]?.length ?? 0) / SAMPLE_RATE;
const loudest = (samples: Float32Array | undefined) => (samples ?? new Float32Array()).reduce((most, sample) => Math.max(most, Math.abs(sample)), 0);

describe("a sound being cut", () => {
  it("loses the silence at its ends, its channels staying together, and none within", () => {
    const left = joined(silence(0.5), tone(0.2), silence(0.3), tone(0.2), silence(0.5));
    const right = joined(silence(1.7));
    const cut = trimmed([left, right]);
    expect(seconds(cut)).toBeCloseTo(0.7, 1);
    expect(cut[1]).toHaveLength(cut[0]!.length);
    expect(() => trimmed([silence(1)])).toThrow();
  });

  it("fades in and out, full between", () => {
    const [sound] = faded([new Float32Array(SAMPLE_RATE).fill(1)], 0.1, 0.2);
    expect(sound?.[0]).toBeLessThan(0.01);
    expect(sound?.[SAMPLE_RATE / 2]).toBe(1);
    expect(sound?.at(-1)).toBeLessThan(0.01);
  });

  it("keeps only as many seconds as it may", () => {
    expect(seconds(shortened([tone(2)], 0.5))).toBe(0.5);
  });
});

describe("a sound made as loud as the rest", () => {
  it("comes out the same whether it was recorded loud or quiet, and never breaks its ceiling", () => {
    const [loud, quiet] = [0.9, 0.01].map((recorded) => loudest(levelled([tone(1, recorded)], -20, 0.05)[0]));
    expect(loud).toBeCloseTo(quiet!, 2);
    expect(loudest(levelled([tone(1)], 0, 0.05)[0])).toBeLessThan(1);
  });

  it("is judged by what the ear hears: a rumble counts for less than a tone", () => {
    const [rumble, higher] = [30, HERTZ].map((hertz) => loudest(levelled([tone(1, 0.1, hertz)], -20, 0.05)[0]));
    expect(rumble).toBeGreaterThan(higher! * 1.5);
  });

  it("is asked for in decibels under full", () => {
    expect(amplitude(0)).toBe(1);
    expect(amplitude(-20)).toBeCloseTo(0.1);
  });
});

describe("sounds put together", () => {
  it("lie over one another, each from its moment", () => {
    const [sound] = mixed([{ channels: [new Float32Array(SAMPLE_RATE).fill(0.2)], at: 0 }, { channels: [new Float32Array(SAMPLE_RATE).fill(0.3)], at: 0.5 }]);
    expect(sound).toHaveLength(1.5 * SAMPLE_RATE);
    expect([0.25, 0.75, 1.25].map((at) => Math.round((sound?.[at * SAMPLE_RATE] ?? 0) * 10) / 10)).toEqual([0.2, 0.5, 0.3]);
  });

  it("go round without a jump where the end meets the start", () => {
    const ramp = Float32Array.from({ length: 2 * SAMPLE_RATE }, (_, i) => i / (2 * SAMPLE_RATE));
    const [round] = rounded([ramp], 0.5);
    expect(round).toHaveLength(1.5 * SAMPLE_RATE);
    expect(Math.abs(round!.at(-1)! - round![0]!)).toBeLessThan(0.001);
    expect(Math.abs(ramp.at(-1)! - ramp[0]!)).toBeGreaterThan(0.9);
  });
});

describe("a sound that goes brrr", () => {
  /** A tone as rich in overtones as a horn's: one sharp beat after another. */
  const horn = (hertz: number) => Float32Array.from({ length: SAMPLE_RATE * 2 }, (_, i) => ((i * hertz) / SAMPLE_RATE) % 1 - 0.5);

  it("is a tone so deep that its beats are heard one by one", () => {
    expect(buzzing([horn(38)])).toBe(1);
    expect(buzzing([horn(38), horn(38)])).toBe(1);
  });

  it("is not a higher horn, a plain deep hum under what loudspeakers play, or a blow", () => {
    expect(buzzing([horn(150)])).toBe(0);
    expect(buzzing([joined(tone(1, 0.5, 40), tone(1))])).toBe(0);
    const blow = Float32Array.from(tone(1), (sample, i) => sample * Math.exp(-i / 3000));
    expect(buzzing([blow])).toBe(0);
    expect(buzzing([silence(1)])).toBe(0);
  });

  it("is told by how much of it buzzes", () => {
    const half = buzzing([joined(horn(38), tone(2, 0.3))]);
    expect(half).toBeGreaterThan(0.3);
    expect(half).toBeLessThan(0.7);
  });
});
