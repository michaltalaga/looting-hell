import type { InjuryDefinition } from "../../domain/rules/ruleset";

/** The injury roll is a d100. */
export const INJURY_ROLL_SIDES = 100;

const MISSED_BATTLES = 1;
const CRACKED_SKULL_HEAL_COST = 24;
const DEEP_WOUNDS_HEAL_COST = 16;
const LASTING_LOSS = -1;

export const DEAD: InjuryDefinition = { id: "dead", name: "Dead", outcome: { kind: "dead" } };
export const LOST_EYE: InjuryDefinition = {
  id: "lost-eye",
  name: "Lost an eye",
  outcome: { kind: "lasting", statId: "toughness", amount: LASTING_LOSS },
};
export const SMASHED_LEG: InjuryDefinition = {
  id: "smashed-leg",
  name: "Smashed leg",
  outcome: { kind: "lasting", statId: "move", amount: LASTING_LOSS },
};
export const MANGLED_HAND: InjuryDefinition = {
  id: "mangled-hand",
  name: "Mangled hand",
  outcome: { kind: "lasting", statId: "wounds", amount: LASTING_LOSS },
};
export const CRACKED_SKULL: InjuryDefinition = {
  id: "cracked-skull",
  name: "Cracked skull",
  outcome: { kind: "missBattles", battles: MISSED_BATTLES, healCost: CRACKED_SKULL_HEAL_COST },
};
export const DEEP_WOUNDS: InjuryDefinition = {
  id: "deep-wounds",
  name: "Deep wounds",
  outcome: { kind: "missBattles", battles: MISSED_BATTLES, healCost: DEEP_WOUNDS_HEAL_COST },
};
export const FULL_RECOVERY: InjuryDefinition = {
  id: "full-recovery",
  name: "Full recovery",
  outcome: { kind: "recovered" },
};

export interface InjuryTableEntry {
  /** The highest roll that gives this injury. */
  readonly upTo: number;
  readonly injury: InjuryDefinition;
}

export const INJURY_TABLE: readonly InjuryTableEntry[] = [
  { upTo: 12, injury: DEAD },
  { upTo: 20, injury: LOST_EYE },
  { upTo: 28, injury: SMASHED_LEG },
  { upTo: 36, injury: MANGLED_HAND },
  { upTo: 60, injury: CRACKED_SKULL },
  { upTo: 75, injury: DEEP_WOUNDS },
  { upTo: INJURY_ROLL_SIDES, injury: FULL_RECOVERY },
];

export function injuryForRoll(table: readonly InjuryTableEntry[], roll: number): InjuryDefinition {
  const entry = table.find((candidate) => roll <= candidate.upTo);
  if (!entry) throw new Error(`No injury for a roll of ${roll}`);
  return entry.injury;
}
