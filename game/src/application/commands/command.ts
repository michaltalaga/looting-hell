import type { BattleReport } from "../../domain/contracts/battleReport";
import { applyEvents } from "../../domain/applyEvent";
import type { DomainEvent, StateEvent } from "../../domain/events";
import type { CampaignState, Phase } from "../../domain/model/campaign";
import { wagesOwed } from "../../domain/model/fighter";
import type { Refusal } from "../../domain/model/refusal";
import type { CampaignContext } from "../campaignContext";

export type Command =
  | { readonly type: "hire"; readonly recruitId: string }
  | { readonly type: "heal"; readonly fighterId: string }
  | { readonly type: "raise"; readonly improvementId: string }
  | { readonly type: "goTo"; readonly phase: "camp" | "board" }
  | { readonly type: "chooseMission"; readonly missionId: string }
  | { readonly type: "toggleMuster"; readonly fighterId: string }
  /** The team sets out into battle, with the dice as they lie. */
  | { readonly type: "joinBattle"; readonly dice: number }
  | { readonly type: "recordBattle"; readonly report: BattleReport }
  | { readonly type: "enterCamp" }
  | { readonly type: "grantFunds"; readonly amount: number }
  /** Gives a fighter a status, or takes away one they have. */
  /** Every status the fighter is to have from now on, and no other. */
  | { readonly type: "setStatuses"; readonly fighterId: string; readonly statusIds: readonly string[] }
  | { readonly type: "keepMoment"; readonly name: string }
  /** Goes back to how the campaign stood after an earlier step: `campaign`, as its chronicle tells it. */
  | { readonly type: "goBack"; readonly to: number; readonly campaign: CampaignState }
  | { readonly type: "updateFighters" };

export type CommandType = Command["type"];

export type Outcome =
  | { readonly ok: true; readonly state: CampaignState; readonly events: readonly DomainEvent[] }
  | { readonly ok: false; readonly refusal: Refusal };

/** Handles one type of command. Pure: it reads the state and answers with what happens, which makes the new one. */
export type CommandHandler<C extends Command> = (state: CampaignState, command: C, context: CampaignContext) => Outcome;

/** The command goes ahead: these happen, in order, and the new state is what they come to. */
export function accepted(state: CampaignState, ...events: readonly StateEvent[]): Outcome {
  return { ok: true, state: applyEvents(state, events), events };
}

export function refused(refusal: Refusal): Outcome {
  return { ok: false, refusal };
}

export function requirePhase(state: CampaignState, phase: Phase): Refusal | null {
  return state.phase === phase ? null : { code: "wrongPhase", expected: phase, actual: state.phase };
}

/** While the band owes its fighters wages, it neither hires nor builds. */
export function requireNoWagesOwed(state: CampaignState): Refusal | null {
  const amount = wagesOwed(state.warband.fighters);
  return amount > 0 ? { code: "wagesOwed", amount } : null;
}

export function requireFunds(state: CampaignState, cost: number): Refusal | null {
  return state.funds >= cost ? null : { code: "insufficientFunds", cost, balance: state.funds };
}
