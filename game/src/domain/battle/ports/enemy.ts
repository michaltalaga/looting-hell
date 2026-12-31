import type { BattleEncounter } from "../../contracts/battleEncounter";
import type { BattleReadyRoster } from "../../contracts/battleReadyRoster";
import type { Theme } from "../../model/theme";
import type { RandomSource } from "../../ports/randomSource";
import type { FighterToField } from "../fighterToField";

/** What the theme's foes go by where a warband has its type. */
export const FOES = "foes";

/** Who stands against a roster: their name, the kinds of fighter they are, by the id of the warband type or the foes, and how they weigh. */
export interface Enemy {
  readonly name: string;
  readonly kindsId: string;
  readonly rating: number;
  readonly fighters: readonly FighterToField[];
  /** What is paid for each of them felled, beside whatever else the battle brings. */
  readonly paidForEach: number;
}

/** What decides who the enemy is: who comes, and what for. */
export interface EnemySituation {
  readonly roster: BattleReadyRoster;
  /** The mission fought, if it is one. */
  readonly encounter?: BattleEncounter | undefined;
  readonly theme: Pick<Theme, "warbandTypes" | "equipment" | "abilities">;
  readonly random: RandomSource;
}

/** One kind of enemy, such as a mission's guards; null where it isn't they who stand there. Asked in turn, the first that has somebody. */
export type EnemyKind = (situation: EnemySituation) => Enemy | null;
