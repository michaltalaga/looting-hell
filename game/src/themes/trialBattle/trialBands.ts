import type { EquipmentDefinition } from "../../domain/model/equipment";
import type { RecruitType, WarbandType } from "../../domain/model/warband";

/** The figures dressed from the wardrobe's pieces, by their ids in the content: Mad Meg's band, then the men. */
const DRESSED: readonly RecruitType[] = [
  recruit("matriarch", "Matriarch", [4, 4, 18, 2], ["frying-pan", "cleaver"]),
  recruit("rioter", "Rioter", [4, 3, 10, 2], ["frying-pan"]),
  recruit("looter", "Looter", [5, 3, 10, 2], ["knife"]),
  recruit("hag", "Hag", [4, 3, 8, 2], ["ladle"]),
  recruit("ringer", "Ringer", [4, 3, 10, 2], ["handbell"]),
  recruit("brute", "Brute", [4, 4, 16, 2], ["mallet", "cleaver"]),
  recruit("pig-butcher", "Pig butcher", [4, 5, 18, 2], ["cleaver", "knife"]),
  recruit("goat-preacher", "Goat preacher", [4, 4, 14, 2], ["handbell"]),
  recruit("hooded-skull", "Hooded skull", [4, 4, 12, 2], ["ladle"]),
  recruit("masked-brute", "Masked brute", [4, 5, 20, 2], ["mallet"]),
];

/** Hell's own, sculpted in code twice: for ordinary 3D and for pixel art. */
const CREATURES: readonly RecruitType[] = [
  recruit("nailed-skeleton", "Nailed skeleton", [4, 4, 12, 2], ["notched-sword"]),
  recruit("flayer", "Flayer demon", [5, 5, 26, 3], ["flaying-blade"]),
  recruit("hellhound", "Hellhound", [6, 4, 14, 2], ["jaws"]),
];

/** Whole figures sculpted by script, each a model of its own. */
const WHOLE: readonly RecruitType[] = [
  recruit("peasant-woman", "Peasant woman", [4, 3, 12, 2], ["frying-pan"]),
  recruit("skeleton", "Skeleton", [4, 3, 10, 2], ["claws"]),
  recruit("three-armed-man", "Three-armed man", [4, 4, 16, 2], ["sword", "knife"]),
  recruit("worm", "Worm", [3, 5, 26, 4], ["maw"]),
  recruit("dog", "Dog", [6, 3, 8, 1], ["jaws"]),
  recruit("skeleton-swordsman", "Skeleton swordsman", [4, 4, 12, 2], ["sword"]),
];

/**
 * The trial battle's bands: figures put on a battlefield of their own to see how they look and how fast they draw. Both
 * bands field every figure, the newest first, so all of those are in view from the start. Numbers are placeholders.
 */
const RECRUITS: readonly RecruitType[] = [...DRESSED, ...CREATURES, ...WHOLE];

/** What the figures strike with that the game has no weapon for. */
export const TRIAL_WEAPONS: readonly EquipmentDefinition[] = [
  { id: "claws", name: "Claws", weapon: { range: 1, attacks: 3, strength: 3, damage: 2, critical: 4 } },
  { id: "jaws", name: "Jaws", weapon: { range: 1, attacks: 3, strength: 3, damage: 2, critical: 4 } },
  { id: "notched-sword", name: "Notched sword", weapon: { range: 1, attacks: 3, strength: 4, damage: 2, critical: 4 } },
  { id: "flaying-blade", name: "Flaying blade", weapon: { range: 1, attacks: 3, strength: 5, damage: 3, critical: 6 } },
  { id: "maw", name: "Maw", weapon: { range: 2, attacks: 2, strength: 5, damage: 4, critical: 8 } },
];

export const TRIAL_BANDS: readonly WarbandType[] = [band("trial-band", "The trial band"), band("trial-rivals", "Their rivals")];

function recruit(id: string, name: string, [move, toughness, wounds, size]: readonly [number, number, number, number], equipment: readonly string[]): RecruitType {
  return { id, name, cost: 0, stats: { move, toughness, wounds, size }, equipment, abilities: [], hireable: false, figure: id };
}

/** A band of every figure, each fighter called by its kind. */
function band(id: string, name: string): WarbandType {
  return { id, name, tagline: "", recruits: RECRUITS, startingRoster: [], baseCapacity: RECRUITS.length, abilities: [], namePool: RECRUITS.map((kind) => kind.name) };
}
