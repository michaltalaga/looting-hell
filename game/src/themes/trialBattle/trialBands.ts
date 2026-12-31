import type { AbilityGrant } from "../../domain/model/abilities";
import type { EquipmentDefinition } from "../../domain/model/equipment";
import type { RecruitType, WarbandType } from "../../domain/model/warband";

/** What the figures have alike: how much they do in a turn, and what no figure here is told apart by. */
const ORDINARY = { points: 6, shoot: 2, toughness: 4 };

/** What skeletons have of their own. */
const BONES: readonly AbilityGrant[] = [{ id: "no-blood" }];

/** The figures dressed from the wardrobe's pieces, by their ids in the content: Mad Meg's band, then the men, then the dead. */
const DRESSED: readonly RecruitType[] = [
  recruit("matriarch", "Matriarch", [2, 6, 5, 60], ["frying-pan", "cleaver"]),
  recruit("rioter", "Rioter", [2, 4, 4, 30], ["frying-pan"]),
  recruit("looter", "Looter", [2.5, 3, 3, 30], ["knife"]),
  recruit("hag", "Hag", [2, 4, 3, 24], ["ladle"]),
  recruit("ringer", "Ringer", [2, 3, 4, 30], ["handbell"]),
  recruit("brute", "Brute", [2, 5, 6, 48], ["mallet", "cleaver"]),
  recruit("pig-butcher", "Pig butcher", [2, 5, 6, 54], ["cleaver", "knife"]),
  recruit("goat-preacher", "Goat preacher", [2, 4, 4, 42], ["handbell"]),
  recruit("hooded-skull", "Hooded skull", [2, 4, 4, 36], ["ladle"]),
  recruit("masked-brute", "Masked brute", [2, 5, 6, 60], ["mallet"]),
  recruit("nailed-skeleton", "Nailed skeleton", [2, 4, 4, 36], ["notched-sword"], BONES),
  recruit("skeleton", "Skeleton", [2, 4, 4, 30], ["notched-sword"], BONES),
];

/** Hell's own, sculpted in code twice: for ordinary 3D and for pixel art. */
const CREATURES: readonly RecruitType[] = [
  recruit("flayer", "Flayer demon", [2.5, 6, 6, 78], ["flaying-blade"]),
  recruit("hellhound", "Hellhound", [3, 4, 4, 42], ["jaws"]),
];

/** Whole figures sculpted by script, each a model of its own. */
const WHOLE: readonly RecruitType[] = [
  recruit("peasant-woman", "Peasant woman", [2, 3, 4, 36], ["frying-pan"]),
  recruit("three-armed-man", "Three-armed man", [2, 5, 5, 48], ["sword", "knife"]),
  recruit("worm", "Worm", [1.5, 4, 7, 78], ["maw"]),
  recruit("dog", "Dog", [3, 3, 3, 24], ["jaws"]),
];

/**
 * The trial battle's bands: figures put on a battlefield of their own to see how they look and how fast they draw. Both
 * bands field every figure, the newest first, so all of those are in view from the start. Numbers are placeholders.
 */
const RECRUITS: readonly RecruitType[] = [...DRESSED, ...CREATURES, ...WHOLE];

/** What the figures strike with that the game has no weapon for. */
export const TRIAL_WEAPONS: readonly EquipmentDefinition[] = [
  { id: "jaws", name: "Jaws", sound: "bite", weapon: { points: 2, damage: 6, mostDamage: 11, range: 1.2, noise: 19 } },
  { id: "notched-sword", name: "Notched sword", sound: "blade", weapon: { points: 3, damage: 9, mostDamage: 17, range: 1.2, noise: 26 } },
  { id: "flaying-blade", name: "Flaying blade", sound: "great-blade", weapon: { points: 4, damage: 16, mostDamage: 28, range: 1.2, noise: 31 } },
  { id: "maw", name: "Maw", sound: "bite", weapon: { points: 4, damage: 14, mostDamage: 26, range: 2.4, noise: 31 } },
];

export const TRIAL_BANDS: readonly WarbandType[] = [band("trial-band", "The trial band"), band("trial-rivals", "Their rivals")];

function recruit(id: string, name: string, [move, fight, strength, wounds]: readonly [move: number, fight: number, strength: number, wounds: number], equipment: readonly string[], abilities: readonly AbilityGrant[] = []): RecruitType {
  return { id, name, cost: 0, stats: { ...ORDINARY, move, fight, strength, wounds }, equipment, abilities, hireable: false, figure: id };
}

/** A band of every figure, each fighter called by its kind. */
function band(id: string, name: string): WarbandType {
  return { id, name, tagline: "", recruits: RECRUITS, startingRoster: [], baseCapacity: RECRUITS.length, abilities: [], namePool: RECRUITS.map((kind) => kind.name) };
}
