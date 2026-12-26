import { SAMPLE_RATE } from "./samples.ts";
import type { Channels } from "./samples.ts";

/** The ear hears a tone's beats one by one, as a brrr, where they come this many times a second. */
const BEATS = { from: 18, to: 60 } as const;
/** Pitches heard as a tone. One that explains the sound as well is what is heard, not the beat under it. */
const TONES = { from: 70, to: 900 } as const;
/** How alike one beat and the next must be, from 0 to 1, and how much more alike than any two waves of a tone. */
const ALIKE = 0.6;
const MORE_ALIKE = 0.2;
/** What small loudspeakers play of a sound starts about here, in hertz. */
const HEARD_FROM_HERTZ = 150;
/** Every so many samples are taken as one: beats and tones are all far lower than what that loses. */
const COARSE = 8;
const RATE = SAMPLE_RATE / COARSE;
/** Seconds listened to at a time, in which even the slowest beat comes several times. */
const LISTEN = 0.3;
/** Quieter than this part of the whole, a stretch is hardly heard. */
const FAINT = 0.4;

function coarse(channels: Channels): Float32Array {
  const long = Math.floor((channels[0]?.length ?? 0) / COARSE);
  return Float32Array.from({ length: long }, (_, i) => {
    let sum = 0;
    for (const channel of channels) for (let k = 0; k < COARSE; k++) sum += channel[i * COARSE + k] ?? 0;
    return sum / (COARSE * channels.length);
  });
}

/** Without what lies under the lowest pitch heard, taken off twice, as once leaves a good part of it. */
function withoutRumble(sound: Float32Array): Float32Array {
  const passed = Math.exp((-2 * Math.PI * HEARD_FROM_HERTZ) / RATE);
  const once = (samples: Float32Array) => {
    let before = 0;
    let high = 0;
    return samples.map((sample) => {
      high = passed * (high + sample - before);
      before = sample;
      return high;
    });
  };
  return once(once(sound));
}

const strength = (sound: Float32Array) => Math.sqrt(sound.reduce((sum, sample) => sum + sample * sample, 0) / Math.max(1, sound.length));

/** How alike the sound is to itself a moment later, at best, for waves coming so many times a second. */
function likeness(sound: Float32Array, { from, to }: { readonly from: number; readonly to: number }): number {
  let best = 0;
  for (let later = Math.floor(RATE / to); later <= RATE / from; later++) {
    let both = 0;
    let first = 0;
    let second = 0;
    for (let i = 0; i + later < sound.length; i++) {
      const now = sound[i] ?? 0;
      const then = sound[i + later] ?? 0;
      both += now * then;
      first += now * now;
      second += then * then;
    }
    best = Math.max(best, both / Math.sqrt(first * second || 1));
  }
  return best;
}

/** How much of the sound, from 0 to 1, is a tone so deep that it is heard as a buzz: brrr. */
export function buzzing(channels: Channels): number {
  const heard = withoutRumble(coarse(channels));
  const long = Math.round(LISTEN * RATE);
  const loud = strength(heard) * FAINT;
  let listened = 0;
  let buzzes = 0;
  for (let from = 0; from + long <= heard.length; from += long) {
    const stretch = heard.subarray(from, from + long);
    if (strength(stretch) < loud) continue;
    listened++;
    const beat = likeness(stretch, BEATS);
    if (beat > ALIKE && beat > likeness(stretch, TONES) + MORE_ALIKE) buzzes++;
  }
  return listened === 0 ? 0 : buzzes / listened;
}
