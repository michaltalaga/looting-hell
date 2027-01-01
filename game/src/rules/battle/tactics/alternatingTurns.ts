import { ailmentOf } from "../../../domain/battle/ailments";
import type { BattleFighter, BattleFighterId, SideId } from "../../../domain/battle/battleState";
import { findBattleFighter } from "../../../domain/battle/battleState";
import type { NextTurn, TurnOrder } from "../../../domain/battle/ports/turnOrder";
import type { FightCause } from "../../../domain/battle/tacticalEvents";
import type { TacticalState } from "../../../domain/battle/tacticalState";
import { isInFight } from "../../../domain/battle/tacticalState";

/** How many turns of one side in a row show it that the other has none left this round: one of theirs would have come between. */
const SHOWN_BY = 2;

/**
 * The sides take turns to have one fighter each act, until everybody in the fight has acted once; then a new round begins, another
 * side the first to act in it. The first round is opened by whoever was come upon: by the side whose watch noticed the others, or
 * by the one that a free blow was struck at; and by those who waited before a door for one who has come out of it to them.
 */
export class AlternatingTurns implements TurnOrder {
  opener({ battle, sideToAct }: TacticalState, { by, whom }: FightCause): SideId {
    const comeUpon = battle.barrier?.lastOut?.fighterId === by ? whom : by;
    return findBattleFighter(battle, comeUpon)?.sideId ?? sideToAct;
  }

  after(state: TacticalState, fighterId: BattleFighterId): NextTurn {
    const { activation, battle, opener, sideToAct } = state;
    const sides = battle.sides.map(({ id }) => id);
    const ready = activation?.isFree ? [] : battle.fighters.filter((fighter) => fighter.id !== fighterId && this.isYetToAct(state, fighter));
    const next = [...sidesAfter(sides, sideToAct), sideToAct].find((sideId) => ready.some((fighter) => fighter.sideId === sideId));
    if (next !== undefined) return { sideId: next, opensRound: false };
    const [other = opener] = sidesAfter(sides, activation?.isFree ? sideToAct : opener);
    return { sideId: other, opensRound: true };
  }

  /** The stunned let their turn go by. */
  isYetToAct(state: TacticalState, fighter: BattleFighter): boolean {
    return isInFight(state, fighter) && !state.spent.includes(fighter.id) && !ailmentOf(fighter, "stunned");
  }

  /** Once the enemy has no turn left this round, and has shown as much by letting the side's last turn go unanswered. A blow on its way is waited for all the same. */
  goesAlongside(state: TacticalState): boolean {
    const { activation, battle, phase, sideToAct, spent } = state;
    const turns = [...spent, ...(activation ? [activation.fighterId] : [])].slice(-SHOWN_BY);
    const isShown = turns.length === SHOWN_BY && turns.every((id) => findBattleFighter(battle, id)?.sideId === sideToAct);
    const isOver = battle.fighters.every((fighter) => fighter.sideId === sideToAct || !this.isYetToAct(state, fighter));
    return phase === "fighting" && isShown && isOver && battle.fighters.every(({ blow }) => blow === null);
  }
}

/** The other sides in the order they take turns after this one. */
function sidesAfter(sides: readonly SideId[], sideId: SideId): readonly SideId[] {
  const at = sides.indexOf(sideId);
  return [...sides.slice(at + 1), ...sides.slice(0, at)];
}
