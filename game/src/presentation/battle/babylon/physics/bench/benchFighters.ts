import type { RandomSource } from "../../../../../domain/ports/randomSource";
import type { WornPart } from "../effectsCrowd.ts";
import type { BakedModel } from "./bakeBody.ts";
import type { StandingFighter } from "./standInCrowd.ts";

type Rgba = readonly [number, number, number, number];

const SKINS: readonly Rgba[] = [
  [0.88, 0.69, 0.56, 1],
  [0.76, 0.57, 0.42, 1],
  [0.55, 0.38, 0.26, 1],
  [0.93, 0.78, 0.66, 1],
];
const CLOTHS: readonly Rgba[] = [
  [0.7, 0.23, 0.16, 1],
  [0.88, 0.75, 0.38, 1],
  [0.35, 0.36, 0.5, 1],
  [0.3, 0.42, 0.24, 1],
  [0.45, 0.33, 0.25, 1],
  [0.82, 0.8, 0.74, 1],
];
const LEATHER: Rgba = [0.23, 0.16, 0.12, 1];
const IRON: Rgba = [0.5, 0.5, 0.52, 1];
const WHITE: Rgba = [1, 1, 1, 1];
const BREASTPLATE_CHANCE = 0.3;
const SKIRT_CHANCE = 0.2;
/** Metres between neighbours in the crowd's grid, and how far each strays from its spot. */
const SPACING = 1.4;
const STRAY = 0.4;
/** Clips the crowd plays, and how often each. */
const CLIPS = ["idle", "combat-idle", "walk", "attack", "slash", "shield-idle"];

/** Parts every fighter has: skin and eyes; the rest are clothes and armour picked per fighter. */
const PART_LOOKS: Readonly<Record<string, (random: RandomSource, skin: Rgba) => Rgba | undefined>> = {
  body: (_random, skin) => skin,
  head: (_random, skin) => skin,
  eyes: () => WHITE,
  shirt: (random) => pick(random, CLOTHS),
  trousers: (random) => pick(random, CLOTHS),
  boots: () => LEATHER,
  breastplate: (random) => (random.next() < BREASTPLATE_CHANCE ? IRON : undefined),
  skirt: (random) => (random.next() < SKIRT_CHANCE ? pick(random, CLOTHS) : undefined),
};

/** `count` fighters standing in a loose square crowd centred on the origin, each dressed at random. */
export function benchFighters(random: RandomSource, model: BakedModel, count: number): StandingFighter[] {
  const side = Math.ceil(Math.sqrt(count));
  const half = ((side - 1) * SPACING) / 2;
  return Array.from({ length: count }, (_, index) => {
    const clip = pick(random, CLIPS);
    const rows = model.clips.get(clip);
    return {
      id: `fighter-${index}`,
      x: (index % side) * SPACING - half + (random.next() - 0.5) * 2 * STRAY,
      z: Math.floor(index / side) * SPACING - half + (random.next() - 0.5) * 2 * STRAY,
      facing: random.next() * 2 * Math.PI,
      clip,
      offset: rows ? Math.floor(random.next() * (rows.end - rows.start + 1)) : 0,
      wears: dress(random, model.body.parts.map((part) => part.name)),
    };
  });
}

function dress(random: RandomSource, partNames: readonly string[]): WornPart[] {
  const skin = pick(random, SKINS);
  return partNames.flatMap((name, part) => {
    const color = PART_LOOKS[name]?.(random, skin);
    return color ? [{ part, color }] : [];
  });
}

function pick<T>(random: RandomSource, items: readonly T[]): T {
  return items[Math.floor(random.next() * items.length)]!;
}
