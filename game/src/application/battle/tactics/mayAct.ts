import type { BattleFighter, SideId } from "../../../domain/battle/battleState";
import { findBattleFighter, isStanding } from "../../../domain/battle/battleState";
import type { TacticalRefusal } from "../../../domain/battle/tacticalRefusal";
import type { Activation, Deed, TacticalState } from "../../../domain/battle/tacticalState";
import type { TacticalContext } from "./tacticalCommands";

/** Why these can't be sent anywhere: their side doesn't walk about freely, or its permit is being read, or one of them can't go. */
export function walkingProblem(state: TacticalState, sideId: SideId, fighterIds: readonly string[]): TacticalRefusal | null {
  if (state.phase !== "walking") return { code: "wrongPhase" };
  if (state.permit?.shown) return { code: "permitShown" };
  if (fighterIds.length === 0) return { code: "nobodySent" };
  for (const fighterId of fighterIds) {
    const fighter = findBattleFighter(state.battle, fighterId);
    if (!fighter) return { code: "unknownFighter", fighterId };
    if (fighter.sideId !== sideId) return { code: "notYourFighter", fighterId };
    if (!isStanding(fighter)) return { code: "fighterDown", fighterId };
  }
  return null;
}

/** Why the side can't act now: the battle isn't being fought, it isn't the side's turn, or fighters are still walking or striking, where that has to be waited for. */
export function turnProblem(state: TacticalState, sideId: SideId, { playback }: TacticalContext, isMeanwhile = false): TacticalRefusal | null {
  if (state.phase !== "fighting") return { code: "wrongPhase" };
  if (state.sideToAct !== sideId) return { code: "notYourTurn" };
  if (!isMeanwhile && playback.busy(state.battle)) return { code: "stillMoving" };
  return null;
}

export type Acting = { readonly ok: true; readonly fighter: BattleFighter; readonly activation: Activation } | { readonly ok: false; readonly refusal: TacticalRefusal };

/** The side's fighter acting now, if it is the one named and may still do this in its turn. */
export function actingFighter(state: TacticalState, sideId: SideId, fighterId: string, deed: Deed["type"], context: TacticalContext, isMeanwhile = false): Acting {
  const blocked = turnProblem(state, sideId, context, isMeanwhile);
  if (blocked) return { ok: false, refusal: blocked };
  const { activation } = state;
  const fighter = findBattleFighter(state.battle, fighterId);
  if (!fighter || fighter.sideId !== sideId || activation?.fighterId !== fighter.id) return { ok: false, refusal: { code: "notActing", fighterId } };
  const forbidden = context.allowance.forbids(deed, activation, context.tactics.means(fighter, state.battle));
  return forbidden ? { ok: false, refusal: forbidden } : { ok: true, fighter, activation };
}
