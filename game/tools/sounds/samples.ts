/** Samples a second in everything the tool works on; Opus files hold the same. */
export const SAMPLE_RATE = 48000;

/** A sound as its samples, one row for each channel, all equally long. */
export type Channels = readonly Float32Array[];

/** Below this part of its loudest sample a sound counts as silent at its ends. */
const SILENCE = 0.01;
/** Left before the first and after the last loud sample, so nothing starts or ends with a click. */
const LEAD_IN = 0.003;
/** Lowest pitch the measure of loudness hears whole: a rumble moves a loudspeaker, but the ear hears little of it. */
const HEARD_FROM_HERTZ = 120;
/** No sample goes over this. */
const CEILING = 0.89;

const samples = (seconds: number) => Math.round(seconds * SAMPLE_RATE);
export const amplitude = (decibels: number) => 10 ** (decibels / 20);

function loudestSample(channels: Channels): number {
  let loudest = 0;
  for (const channel of channels) for (const sample of channel) loudest = Math.max(loudest, Math.abs(sample));
  return loudest;
}

/** The sound without the silence at its ends. */
export function trimmed(channels: Channels): Channels {
  const quiet = loudestSample(channels) * SILENCE;
  let first = Infinity;
  let last = 0;
  for (const channel of channels) {
    const starts = channel.findIndex((sample) => Math.abs(sample) > quiet);
    if (starts >= 0) first = Math.min(first, starts);
    last = Math.max(last, channel.findLastIndex((sample) => Math.abs(sample) > quiet));
  }
  if (first === Infinity) throw new Error("There is nothing but silence");
  return channels.map((channel) => channel.slice(Math.max(0, first - samples(LEAD_IN)), last + samples(LEAD_IN)));
}

export function faded(channels: Channels, fadeIn: number, fadeOut: number): Channels {
  return channels.map((channel) => {
    const rising = Math.min(samples(fadeIn), channel.length);
    const falling = Math.min(samples(fadeOut), channel.length);
    return channel.map((sample, i) => sample * Math.min(1, (i + 1) / rising) * Math.min(1, (channel.length - i) / falling));
  });
}

/** How loud the sound is at its loudest, listening `window` seconds at a time. */
function loudness(channels: Channels, window: number): number {
  const passed = Math.exp((-2 * Math.PI * HEARD_FROM_HERTZ) / SAMPLE_RATE);
  const long = samples(window);
  let loudest = 0;
  for (const channel of channels) {
    let before = 0;
    let high = 0;
    let sum = 0;
    const squares = new Float32Array(channel.length);
    for (const [i, sample] of channel.entries()) {
      high = passed * (high + sample - before);
      before = sample;
      squares[i] = high * high;
      sum += high * high - (i >= long ? (squares[i - long] ?? 0) : 0);
      loudest = Math.max(loudest, sum);
    }
  }
  return Math.sqrt(loudest / Math.min(long, channels[0]?.length ?? 1));
}

/** The sound made as loud as asked, in decibels under full, or as near as its peaks allow. */
export function levelled(channels: Channels, decibels: number, window: number): Channels {
  const gain = Math.min(amplitude(decibels) / loudness(channels, window), CEILING / loudestSample(channels));
  return channels.map((channel) => channel.map((sample) => sample * gain));
}

/** Several sounds as one, each from its own moment. */
export function mixed(layers: readonly { readonly channels: Channels; readonly at: number }[]): Channels {
  const long = Math.max(...layers.map(({ channels, at }) => samples(at) + (channels[0]?.length ?? 0)));
  return (layers[0]?.channels ?? []).map((_, row) => {
    const mix = new Float32Array(long);
    for (const { channels, at } of layers) {
      const starts = samples(at);
      for (const [i, sample] of (channels[row] ?? []).entries()) mix[starts + i] = (mix[starts + i] ?? 0) + sample;
    }
    return mix;
  });
}

/** The sound cut to a round: its last `overlap` seconds are melted into its first, so the end runs on into the start. */
export function rounded(channels: Channels, overlap: number): Channels {
  return channels.map((channel) => {
    const melted = samples(overlap);
    const round = channel.slice(0, channel.length - melted);
    for (let i = 0; i < melted; i++) {
      const turn = (Math.PI / 2) * (i / melted);
      round[i] = (channel[i] ?? 0) * Math.sin(turn) + (channel[round.length + i] ?? 0) * Math.cos(turn);
    }
    return round;
  });
}

/** The first `seconds` of the sound. */
export function shortened(channels: Channels, seconds: number): Channels {
  return channels.map((channel) => channel.slice(0, samples(seconds)));
}
