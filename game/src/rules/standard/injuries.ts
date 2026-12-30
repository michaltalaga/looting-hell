import type { Stats } from "../../domain/model/stats";
import type { InjuryDefinition } from "../../domain/rules/ruleset";
import { FIGHT, MOVE, ORDINARY_HUMAN, SHOOT, TOUGHNESS } from "./stats";

/** The injury roll is a d100. */
export const INJURY_ROLL_SIDES = 100;

/** Missions a fighter sits out, by how bad the wound is. */
const LIGHT_WOUND_MISSIONS = 1;
const DEEP_WOUND_MISSIONS = 2;
const GRAVE_WOUND_MISSIONS = 3;
const BATTERED_HEAL_COST = 25;
const DEEP_WOUNDS_HEAL_COST = 50;
const CRACKED_SKULL_HEAL_COST = 75;
/** What a lasting wound takes: a point, or this much of the way for an action point, in metres. */
const LASTING_LOSS = -1;
const LIMP = -0.5;
/** How much each point of Toughness over the ordinary, or under it, adds to the roll for whoever was struck down. */
const HELP_OF_TOUGHNESS = 3;

export const DEAD: InjuryDefinition = { id: "dead", name: "Dead", outcome: { kind: "dead" } };
export const LOST_EYE: InjuryDefinition = {
  id: "lost-eye",
  name: "Lost an eye",
  outcome: { kind: "lasting", statId: SHOOT.id, amount: LASTING_LOSS },
};
export const SMASHED_LEG: InjuryDefinition = {
  id: "smashed-leg",
  name: "Smashed leg",
  outcome: { kind: "lasting", statId: MOVE.id, amount: LIMP },
};
export const MANGLED_HAND: InjuryDefinition = {
  id: "mangled-hand",
  name: "Mangled hand",
  outcome: { kind: "lasting", statId: FIGHT.id, amount: LASTING_LOSS },
};
export const CRACKED_SKULL: InjuryDefinition = {
  id: "cracked-skull",
  name: "Cracked skull",
  outcome: { kind: "missBattles", battles: GRAVE_WOUND_MISSIONS, healCost: CRACKED_SKULL_HEAL_COST },
};
export const DEEP_WOUNDS: InjuryDefinition = {
  id: "deep-wounds",
  name: "Deep wounds",
  outcome: { kind: "missBattles", battles: DEEP_WOUND_MISSIONS, healCost: DEEP_WOUNDS_HEAL_COST },
};
export const BATTERED: InjuryDefinition = {
  id: "battered",
  name: "Battered and bruised",
  outcome: { kind: "missBattles", battles: LIGHT_WOUND_MISSIONS, healCost: BATTERED_HEAL_COST },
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
  { upTo: 46, injury: CRACKED_SKULL },
  { upTo: 60, injury: DEEP_WOUNDS },
  { upTo: 78, injury: BATTERED },
  { upTo: INJURY_ROLL_SIDES, injury: FULL_RECOVERY },
];

/** What somebody with these numbers makes of a roll: the tough get off more lightly. */
export function borne(roll: number, stats: Stats): number {
  const over = (stats[TOUGHNESS.id] ?? 0) - (ORDINARY_HUMAN[TOUGHNESS.id] ?? 0);
  return Math.min(INJURY_ROLL_SIDES, Math.max(1, roll + over * HELP_OF_TOUGHNESS));
}

export function injuryForRoll(table: readonly InjuryTableEntry[], roll: number): InjuryDefinition {
  const entry = table.find((candidate) => roll <= candidate.upTo);
  if (!entry) throw new Error(`No injury for a roll of ${roll}`);
  return entry.injury;
}
