// Makes the game's sounds and music (npm run bake:sounds): each cut out of the recordings in pipeline/sources/sounds/, made as loud as the rest and
// packed small, as `recipes.ts` says. It needs ffmpeg. All of them are made, or those whose names are given: npm run bake:sounds -- crow step-soft

import { execFile } from "node:child_process";
import { mkdirSync, readdirSync, rmSync } from "node:fs";
import { availableParallelism } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { buzzing } from "./buzz.ts";
import { RECIPES } from "./recipes.ts";
import type { Cut, Recipe } from "./recipes.ts";
import { SAMPLE_RATE, amplitude, faded, levelled, mixed, rounded, shortened, trimmed } from "./samples.ts";
import type { Channels } from "./samples.ts";

const SOURCES = join(import.meta.dirname, "..", "..", "..", "pipeline", "sources", "sounds");
const FOLDER = join(import.meta.dirname, "..", "..", "src", "themes", "lootingHell", "sounds");
const BYTES_A_SAMPLE = 4;
const MOST_BYTES = 2 ** 30;

/** How loud each kind of sound is made (decibels under full, listening so many seconds at a time) and how small it is packed (kilobits a second). */
const KINDS = {
  shot: { decibels: -12, window: 0.05, channels: 1, kilobits: 56 },
  loop: { decibels: -20, window: 3, channels: 1, kilobits: 56 },
  music: { decibels: -16, window: 3, channels: 2, kilobits: 96 },
} as const;
const SHOT_FADE_IN = 0.002;
const SHOT_FADE_OUT = 0.04;
/** How much of a loop's end is melted into its start, in seconds, at most a quarter of it. */
const LOOP_OVERLAP = 2;
const LOOP_OVERLAP_PART = 0.25;
/** A sound of which more than this part buzzes is warned of. */
const MOSTLY = 0.5;

const run = promisify(execFile);

async function decoded({ file, from, to, filter }: Cut, channels: number): Promise<Channels> {
  const cut = [...(from === undefined ? [] : ["-ss", `${from}`]), ...(to === undefined ? [] : ["-to", `${to}`])];
  const filters = [`aresample=${SAMPLE_RATE}`, ...(filter ? [filter] : [])].join(",");
  const args = ["-v", "error", ...cut, "-i", join(SOURCES, file), "-af", filters, "-ac", `${channels}`, "-ar", `${SAMPLE_RATE}`, "-f", "f32le", "-"];
  const { stdout } = await run("ffmpeg", args, { encoding: "buffer", maxBuffer: MOST_BYTES });
  const long = stdout.length / BYTES_A_SAMPLE / channels;
  return Array.from({ length: channels }, (_, row) => Float32Array.from({ length: long }, (_value, i) => stdout.readFloatLE((i * channels + row) * BYTES_A_SAMPLE)));
}

/** The recipe's cuts laid over one another, each made equally loud first, then as much louder or quieter as it says. */
async function assembled({ kind, cuts }: Recipe): Promise<Channels> {
  const { decibels, window, channels } = KINDS[kind];
  const layers = await Promise.all(
    cuts.map(async (cut) => {
      const sound = levelled(trimmed(await decoded(cut, channels)), decibels, window);
      return { channels: sound.map((channel) => channel.map((sample) => sample * amplitude(cut.gain ?? 0))), at: cut.at ?? 0 };
    }),
  );
  if (kind !== "loop") return mixed(layers);
  // Layers of a loop end together, or its end would hold only the longest.
  const shortest = Math.min(...layers.map((layer) => layer.channels[0]?.length ?? 0)) / SAMPLE_RATE;
  return shortened(mixed(layers), shortest);
}

async function cooked(recipe: Recipe): Promise<Channels> {
  const { decibels, window } = KINDS[recipe.kind];
  const sound = await assembled(recipe);
  if (recipe.kind === "loop") {
    const seconds = (sound[0]?.length ?? 0) / SAMPLE_RATE;
    return levelled(rounded(sound, Math.min(LOOP_OVERLAP, seconds * LOOP_OVERLAP_PART)), decibels, window);
  }
  const fadeIn = recipe.kind === "shot" ? recipe.fadeIn : undefined;
  return levelled(faded(sound, fadeIn ?? SHOT_FADE_IN, recipe.fadeOut ?? SHOT_FADE_OUT), decibels, window);
}

async function save(sound: Channels, kilobits: number, file: string): Promise<void> {
  const channels = sound.length;
  const long = sound[0]?.length ?? 0;
  const bytes = Buffer.alloc(long * channels * BYTES_A_SAMPLE);
  for (const [row, channel] of sound.entries()) for (const [i, sample] of channel.entries()) bytes.writeFloatLE(sample, (i * channels + row) * BYTES_A_SAMPLE);
  const packed = run("ffmpeg", [
    ...["-v", "error", "-y", "-f", "f32le", "-ar", `${SAMPLE_RATE}`, "-ac", `${channels}`, "-i", "-"],
    ...["-c:a", "libopus", "-b:a", `${kilobits}k`, "-map_metadata", "-1", "-fflags", "+bitexact", "-flags:a", "+bitexact", file],
  ]);
  packed.child.stdin?.end(bytes);
  await packed;
}

/** The sound's file: its name alone where it has one take, numbered from 1 where it has more. */
const fileOf = (name: string, take: number, takes: number) => (takes === 1 ? `${name}.ogg` : `${name}-${take + 1}.ogg`);

mkdirSync(FOLDER, { recursive: true });
const asked = new Set(process.argv.slice(2));
for (const name of asked) if (!RECIPES[name]) throw new Error(`No sound is called ${name}`);
const all = Object.entries(RECIPES).flatMap(([name, takes]) => takes.map((recipe, take) => ({ name, recipe, file: fileOf(name, take, takes.length) })));
const known = new Set(all.map(({ file }) => file));
for (const file of readdirSync(FOLDER)) if (file.endsWith(".ogg") && !known.has(file)) rmSync(join(FOLDER, file));

const waiting = all.filter(({ name }) => asked.size === 0 || asked.has(name));
async function work(): Promise<void> {
  for (let next = waiting.shift(); next; next = waiting.shift()) {
    const { recipe, file } = next;
    const sound = await cooked(recipe);
    await save(sound, KINDS[recipe.kind].kilobits, join(FOLDER, file)).catch((error: unknown) => {
      throw new Error(`${file} could not be made`, { cause: error });
    });
    console.log(buzzing(sound) > MOSTLY ? `${file} goes brrr: it is a tone so deep that its beats are heard one by one` : file);
  }
}
await Promise.all(Array.from({ length: availableParallelism() }, work));
