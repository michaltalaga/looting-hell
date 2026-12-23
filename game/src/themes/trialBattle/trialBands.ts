import type { EquipmentDefinition } from "../../domain/model/equipment";
import type { RecruitType, WarbandType } from "../../domain/model/warband";

/**
 * The trial battle's bands: figures sculpted by script in another chat, put on a battlefield of their own to see how they
 * look and how fast they draw. Both bands field every figure, so all of them are in view from the start. Numbers are placeholders.
 */
const RECRUITS: readonly RecruitType[] = [
  recruit("peasant-woman", "Peasant woman", [4, 3, 12, 2], ["frying-pan"]),
  recruit("skeleton", "Skeleton", [4, 3, 10, 2], ["claws"]),
  recruit("three-armed-man", "Three-armed man", [4, 4, 16, 2], ["sword", "knife"]),
  recruit("worm", "Worm", [3, 5, 26, 4], ["maw"]),
  recruit("dog", "Dog", [6, 3, 8, 1], ["jaws"]),
  recruit("skeleton-swordsman", "Skeleton swordsman", [4, 4, 12, 2], ["sword"]),
];

/** What the figures without a weapon strike with. */
export const TRIAL_WEAPONS: readonly EquipmentDefinition[] = [
  { id: "claws", name: "Claws", weapon: { range: 1, attacks: 3, strength: 3, damage: 2, critical: 4 } },
  { id: "jaws", name: "Jaws", weapon: { range: 1, attacks: 3, strength: 3, damage: 2, critical: 4 } },
  { id: "maw", name: "Maw", weapon: { range: 2, attacks: 2, strength: 5, damage: 4, critical: 8 } },
];

export const TRIAL_BANDS: readonly WarbandType[] = [band("trial-band", "The trial band"), band("trial-rivals", "Their rivals")];

function recruit(id: string, name: string, [move, toughness, wounds, size]: readonly [number, number, number, number], equipment: readonly string[]): RecruitType {
  return { id, name, cost: 0, stats: { move, toughness, wounds, size }, equipment, abilities: [], hireable: false };
}

/** A band of every figure, each fighter called by its kind. */
function band(id: string, name: string): WarbandType {
  return { id, name, tagline: "", recruits: RECRUITS, startingRoster: [], baseCapacity: RECRUITS.length, abilities: [], namePool: RECRUITS.map((kind) => kind.name) };
}
