import type { Activity, BattleFighter } from "../../../../../domain/battle/battleState";
import type { PartFit } from "../../../../../domain/model/look";
import type { RandomSource } from "../../../../../domain/ports/randomSource";
import type { FighterFigure, HeldPart } from "../../../fighterFigure";
import { modelPath } from "../../../modelCatalogue";
import type { BenchFighter } from "./benchCrowd.ts";

const BODIES = ["man", "woman", "stocky-man", "old-woman", "stout-woman"];
const SKINS = ["#e0b090", "#c29070", "#8c6142", "#eec8a8"];
const CLOTHS = ["#b33a2a", "#e0c060", "#5a5c80", "#4c6a3c", "#735540", "#d2ccbc"];
const LEATHER = "#3a2a1e";
const IRON = "#808080";
const WEAPONS = ["sword", "halberd", "cleaver", "knife", "mallet", "katzbalger", "two-handed-sword"];
const HATS = ["beret", "kettle-hat", "felt-cap", "coif"];
const BREASTPLATE_CHANCE = 0.3;
const SKIRT_CHANCE = 0.2;
const HAT_CHANCE = 0.5;
/** Metres between neighbours in the crowd's grid, and how far each strays from its spot. */
const SPACING = 1.4;
const STRAY = 0.4;
/** What the crowd does, and how often each. */
const ACTIVITIES: readonly Activity[] = ["idle", "idle", "moving", "striking"];

/** How a part sits at its socket, by the part's id: null for one with no fit. */
export type FitOf = (partId: string) => PartFit | null;

/** `count` fighters standing in a loose square crowd centred on the origin, each of a random body, dressed and armed at random. */
export function benchFighters(random: RandomSource, count: number, fitOf: FitOf): BenchFighter[] {
  const side = Math.ceil(Math.sqrt(count));
  const half = ((side - 1) * SPACING) / 2;
  return Array.from({ length: count }, (_, index) => {
    const at = { x: (index % side) * SPACING - half + (random.next() - 0.5) * 2 * STRAY, z: Math.floor(index / side) * SPACING - half + (random.next() - 0.5) * 2 * STRAY };
    const fighter = standingFighter(`fighter-${index}`, at, random.next() * 2 * Math.PI, pick(random, ACTIVITIES));
    return { fighter, figure: dress(random, fitOf) };
  });
}

/** A fighter on the bench's own side, at a spot, turned `facing` radians from +Z, doing what it is given. */
export function standingFighter(id: string, at: { readonly x: number; readonly z: number }, facing: number, activity: Activity): BattleFighter {
  return {
    id,
    sideId: "bench",
    name: id,
    recruitId: "bench",
    stats: {},
    at: { x: at.x, z: at.z },
    facing: { x: Math.sin(facing), z: Math.cos(facing) },
    wounds: 1,
    woundsLeft: 1,
    order: { type: "hold" },
    route: [],
    activity,
    blow: null,
    recovery: 0,
  };
}

function dress(random: RandomSource, fitOf: FitOf): FighterFigure {
  const skin = pick(random, SKINS);
  const clothes: Record<string, string> = { shirt: pick(random, CLOTHS), trousers: pick(random, CLOTHS), boots: LEATHER };
  if (random.next() < BREASTPLATE_CHANCE) clothes["breastplate"] = IRON;
  if (random.next() < SKIRT_CHANCE) clothes["skirt"] = pick(random, CLOTHS);
  const held = [holding(pick(random, WEAPONS), "socket_hand_r", fitOf)];
  if (random.next() < HAT_CHANCE) held.push(holding(pick(random, HATS), "socket_head", fitOf));
  return {
    body: modelPath("bodies", pick(random, BODIES)),
    show: ["body", "head", "eyes", ...Object.keys(clothes)],
    tints: { body: skin, head: skin, ...clothes },
    held,
  };
}

function holding(partId: string, bone: string, fitOf: FitOf): HeldPart {
  return { model: modelPath("parts", partId), bone, fit: fitOf(partId) };
}

function pick<T>(random: RandomSource, items: readonly T[]): T {
  return items[Math.floor(random.next() * items.length)]!;
}
