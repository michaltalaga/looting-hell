import type { StatDefinition } from "../../domain/model/stats";

export const MOVE: StatDefinition = { id: "move", label: "Move", min: 1, max: 8 };
export const FIGHT: StatDefinition = { id: "fight", label: "Fight", min: 1, max: 6 };
export const SHOOT: StatDefinition = { id: "shoot", label: "Shoot", min: 0, max: 6 };
export const TOUGHNESS: StatDefinition = { id: "toughness", label: "Tough", min: 1, max: 6 };
export const WOUNDS: StatDefinition = { id: "wounds", label: "Wounds", min: 1, max: 5 };

export const STANDARD_STATS: readonly StatDefinition[] = [MOVE, FIGHT, SHOOT, TOUGHNESS, WOUNDS];

/** Stats a fighter may gain when they advance. */
export const ADVANCEABLE_STATS: readonly StatDefinition[] = [MOVE, FIGHT, SHOOT, TOUGHNESS];
