import type { StatDefinition, Stats } from "../../domain/model/stats";

// A fighter's own numbers, placeholders until battles are balanced: small ones that somebody can keep in mind, but for HP.
export const POINTS: StatDefinition = { id: "points", label: "Action points", about: "spent on all that is done in a turn", min: 1, max: 12 };
/** How far one action point takes a fighter. */
export const MOVE: StatDefinition = { id: "move", label: "Move", about: "how far one action point takes them", min: 0.5, max: 6, unit: "m", step: 0.5 };
/** How well they strike and ward off blows, hand to hand. */
export const FIGHT: StatDefinition = { id: "fight", label: "Fight", about: "to hit by hand, and not to be hit", min: 1, max: 10 };
export const SHOOT: StatDefinition = { id: "shoot", label: "Shoot", about: "to hit from afar", min: 1, max: 10 };
/** How hard their blows are; a shot is as hard whoever shoots. */
export const STRENGTH: StatDefinition = { id: "strength", label: "Strength", about: "more damage by hand", min: 1, max: 10 };
/** How well they get over being struck down. */
export const TOUGHNESS: StatDefinition = { id: "toughness", label: "Toughness", about: "to survive being struck down", min: 1, max: 10 };
export const WOUNDS: StatDefinition = { id: "wounds", label: "HP", about: "how much damage they can take", min: 1, max: 120 };

export const STANDARD_STATS: readonly StatDefinition[] = [POINTS, MOVE, FIGHT, SHOOT, STRENGTH, TOUGHNESS, WOUNDS];

/** Somebody neither weak nor strong, new to fighting: what the rules measure everybody else by. */
export const ORDINARY_HUMAN: Stats = { [POINTS.id]: 6, [MOVE.id]: 2, [FIGHT.id]: 4, [SHOOT.id]: 4, [STRENGTH.id]: 4, [TOUGHNESS.id]: 4, [WOUNDS.id]: 30 };

/** How far off somebody is whom an arm with a weapon in it reaches. */
const ARMS_REACH = 1.2;

// A weapon's numbers: what a blow or a shot costs, what it does, from the least to the most, and how far off.
export const WEAPON_POINTS: StatDefinition = { id: "points", label: "Action points", about: "what each blow or shot takes", min: 1, max: 12 };
export const DAMAGE: StatDefinition = { id: "damage", label: "Damage", min: 1, max: 100, upTo: "mostDamage" };
export const MOST_DAMAGE: StatDefinition = { id: "mostDamage", label: "Most damage", min: 1, max: 100, aside: true };
export const RANGE: StatDefinition = { id: "range", label: "Range", about: "how far it shoots", min: 1.2, max: 30, unit: "m", step: 0.1, usual: ARMS_REACH };
/** From how far away a blow or a shot is heard, by guards who come to look. */
export const NOISE: StatDefinition = { id: "noise", label: "Noise", min: 1, max: 100, unit: "m", aside: true };

/** The furthest a weapon held in the hand reaches; what goes further is shot. */
const LONGEST_REACH = 3;
/** Whether a weapon with these numbers shoots, rather than strikes. */
export const isShot = (weapon: Stats): boolean => (weapon[RANGE.id] ?? 0) > LONGEST_REACH;

export const WEAPON_STATS: readonly StatDefinition[] = [WEAPON_POINTS, DAMAGE, MOST_DAMAGE, RANGE, NOISE];

/** What armour takes off the damage of every blow and shot. */
export const ARMOUR: StatDefinition = { id: "armour", label: "Armour", about: "off all damage", min: 0, max: 30 };
/** How much it is in the way of whoever wears it as they ward off blows, taken off their Fight. */
export const BURDEN: StatDefinition = { id: "burden", label: "Burden", about: "off Fight when struck at", min: 0, max: 5 };

export const ARMOUR_STATS: readonly StatDefinition[] = [ARMOUR, BURDEN];
