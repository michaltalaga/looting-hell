import type { BattleFighter, BattleFighterId, BattleState, SideId } from "./battleState";
import { isStanding, lastSideStanding } from "./battleState";

/** The one of the enemy whom a side has come to kill. */
export interface Quarry {
  readonly sideId: SideId;
  readonly fighterId: BattleFighterId;
  /** What they are called, with an article, such as "the cantor", as it stands within a sentence. */
  readonly name: string;
}

type Hunted = Pick<BattleState, "quarry" | "fighters">;

/** Whom a side has still to kill; null where it came for nobody, or they have fallen. */
export function quarryOf(battle: Hunted, sideId: SideId): { readonly quarry: Quarry; readonly fighter: BattleFighter } | null {
  const { quarry } = battle;
  const fighter = quarry?.sideId === sideId ? battle.fighters.find(({ id }) => id === quarry.fighterId) : undefined;
  return quarry && fighter && isStanding(fighter) ? { quarry, fighter } : null;
}

/** Whether a side came to kill somebody who has fallen. */
export function isQuarryDown(battle: Hunted, sideId: SideId): boolean {
  return battle.quarry?.sideId === sideId && quarryOf(battle, sideId) === null;
}

/** Whether a side has won whenever it says so: nobody of the enemy is left, or the one it came to kill has fallen and it may leave the others behind. */
export function hasDoneItsJob(battle: Hunted & Pick<BattleState, "sides">, sideId: SideId): boolean {
  return lastSideStanding(battle) === sideId || isQuarryDown(battle, sideId);
}
