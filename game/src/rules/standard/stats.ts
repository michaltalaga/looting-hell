import type { StatDefinition } from "../../domain/model/stats";

// A fighter's own numbers, on Warcry's scale but for Move, in steps. Placeholders: the battle's rules settle them.
export const MOVE: StatDefinition = { id: "move", label: "Move", min: 1, max: 12 };
export const TOUGHNESS: StatDefinition = { id: "toughness", label: "Toughness", min: 1, max: 10 };
export const WOUNDS: StatDefinition = { id: "wounds", label: "HP", min: 1, max: 40 };
export const SIZE: StatDefinition = { id: "size", label: "Size", min: 1, max: 5 };

export const STANDARD_STATS: readonly StatDefinition[] = [MOVE, TOUGHNESS, WOUNDS, SIZE];

/** Stats a fighter may gain when they advance: any but Size, which is the body's, not something learnt. */
export const ADVANCEABLE_STATS: readonly StatDefinition[] = [MOVE, TOUGHNESS, WOUNDS];

// A weapon's numbers: Range in steps (1 strikes only whoever stands next to the fighter), and the Damage of a critical hit beside a plain one.
export const RANGE: StatDefinition = { id: "range", label: "Range", min: 1, max: 25 };
export const ATTACKS: StatDefinition = { id: "attacks", label: "Attacks", min: 1, max: 8 };
export const STRENGTH: StatDefinition = { id: "strength", label: "Strength", min: 1, max: 10 };
export const DAMAGE: StatDefinition = { id: "damage", label: "Damage", min: 1, max: 10 };
export const CRITICAL: StatDefinition = { id: "critical", label: "Critical", min: 1, max: 20 };

/** From how many steps away a blow or a shot is heard, by guards who come to look. */
export const NOISE: StatDefinition = { id: "noise", label: "Noise", min: 1, max: 60, aside: true };

export const WEAPON_STATS: readonly StatDefinition[] = [RANGE, ATTACKS, STRENGTH, DAMAGE, CRITICAL, NOISE];
