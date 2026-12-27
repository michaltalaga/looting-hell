import { findBattleFighter } from "./battleState";
import type { TacticalState } from "./tacticalState";
import { isInFight } from "./tacticalState";

/** How many turns of one side in a row show it that the other has none left this round: one of theirs would have come between. */
const SHOWN_BY = 2;

/**
 * Whether whoever of the side to act goes next needn't wait for those of it still walking: the enemy has no turn left this
 * round, and has shown as much by letting the side's last turn go unanswered. So this tells the side nothing it doesn't know,
 * least of all whether anybody hides near. A blow on its way is waited for all the same.
 */
export function goesAlongside(state: TacticalState): boolean {
  const { activation, battle, phase, sideToAct, spent } = state;
  const turns = [...spent, ...(activation ? [activation.fighterId] : [])].slice(-SHOWN_BY);
  const isShown = turns.length === SHOWN_BY && turns.every((id) => findBattleFighter(battle, id)?.sideId === sideToAct);
  const isOver = battle.fighters.every((fighter) => fighter.sideId === sideToAct || !isInFight(state, fighter) || spent.includes(fighter.id));
  return phase === "fighting" && isShown && isOver && battle.fighters.every(({ blow }) => blow === null);
}
