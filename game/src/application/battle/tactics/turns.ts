import { ailmentOf } from "../../../domain/battle/ailments";
import { applyTacticalEvent, applyTacticalEvents } from "../../../domain/battle/applyTacticalEvent";
import type { BattleFighterId, SideId } from "../../../domain/battle/battleState";
import { findBattleFighter } from "../../../domain/battle/battleState";
import { losing } from "../../../domain/battle/losing";
import { withHandsFree } from "../../../domain/battle/plunder";
import type { TacticalKnowledge } from "../../../domain/battle/ports/tacticalRules";
import type { TacticalFact } from "../../../domain/battle/tacticalEvents";
import type { TacticalState } from "../../../domain/battle/tacticalState";
import { isFought } from "../../../domain/battle/tacticalState";
import { turnLeft } from "../../../domain/battle/turnLeft";
import { enemiesToStrike } from "../../../domain/battle/walks";
import { loadedSince } from "./loadedSince";
import { wonNow } from "./winning";

/** A turn-based battle after a change, and what happened in it. */
export interface TacticalStep {
  readonly state: TacticalState;
  readonly events: readonly TacticalFact[];
}

/** What the end of a turn takes: whose is next, what somebody could still have done in it, and what a side may win by. */
export type TurnContext = Pick<TacticalKnowledge, "turns" | "tactics" | "allowance" | "traits" | "goals" | "space">;

/** Nobody is stunned for longer than this many rounds, so one of them has somebody to begin it. */
const ROUNDS_LET_BY = 3;

/** What it brings that the fighter has acted: another turn, a new round, or, with nobody left on one side who knows of the other, the end of the fight. */
export function afterActivation(state: TacticalState, fighterId: BattleFighterId, context: TurnContext): readonly TacticalFact[] {
  if (!isFought(state)) return [{ type: "activationEnded", fighterId, next: null }, { type: "fightEnded" }];
  const loaded = loadedSince(state, fighterId, context);
  const { sideId, opensRound } = context.turns.after(state, fighterId);
  if (!opensRound) return [...loaded, { type: "activationEnded", fighterId, next: sideId }];
  const ended: readonly TacticalFact[] = [...loaded, { type: "activationEnded", fighterId, next: null }];
  // A free blow is no round's end.
  const since = state.activation?.isFree ? [] : bleeding(applyTacticalEvents(state, ended));
  const after = applyTacticalEvents(state, [...ended, ...since]);
  const won = since.length > 0 ? wonNow(after, context) : [];
  if (won.length > 0) return [...ended, ...since, ...won];
  return [...ended, ...since, ...(isFought(after) ? newRound(after, sideId, context) : [{ type: "fightEnded" } as const])];
}

/** What those who bleed lose as a round ends. */
function bleeding({ battle }: TacticalState): readonly TacticalFact[] {
  return battle.fighters.flatMap((fighter) => {
    const wound = ailmentOf(fighter, "bleeding");
    return wound ? losing(fighter, wound.amount ?? 0, wound.by, "bleeding") : [];
  });
}

/** The next round, begun by this side, or by the next one with somebody who can act: where all are stunned, that round goes by. */
function newRound(state: TacticalState, first: SideId, context: Pick<TurnContext, "turns">, letBy = 0): readonly TacticalFact[] {
  const begins = (sideId: SideId) => ({ type: "roundStarted", round: state.round + 1, sideId }) as const;
  const begun = applyTacticalEvent(state, begins(first));
  const canAct = (sideId: SideId) => begun.battle.fighters.some((fighter) => fighter.sideId === sideId && context.turns.isYetToAct(begun, fighter));
  const sideId = [first, ...state.battle.sides.map(({ id }) => id)].find(canAct);
  if (sideId !== undefined || letBy >= ROUNDS_LET_BY) return [begins(sideId ?? first)];
  return [begins(first), ...newRound(begun, first, context, letBy + 1)];
}

/**
 * Whether the fighter acting has done something and can do nothing more: a free blow is all there is of a turn, and else they may
 * walk no further and strike nobody within reach from where they stand, nor would there be anybody if they put down what is in both their hands.
 */
export function isUsedUp(state: TacticalState, context: Pick<TacticalKnowledge, "space" | "tactics" | "allowance" | "traits">): boolean {
  const { activation, battle } = state;
  const { allowance, space } = context;
  const fighter = activation && findBattleFighter(battle, activation.fighterId);
  if (!fighter || !allowance.hasBegun(activation)) return false;
  if (activation.isFree) return true;
  const { steps, effort } = turnLeft(battle, fighter, activation, context);
  return steps < space.leastWalk && enemiesToStrike({ ...state, battle: withHandsFree(battle) }, fighter, effort, context).length === 0;
}
