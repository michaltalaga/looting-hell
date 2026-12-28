import type { BattleReport } from "../../domain/contracts/battleReport";
import { applyEvents } from "../../domain/applyEvent";
import type { DomainEvent, StateEvent } from "../../domain/events";
import type { CampaignState, Phase } from "../../domain/model/campaign";
import { wagesOwed } from "../../domain/model/fighter";
import type { Refusal } from "../../domain/model/refusal";
import type { CampaignContext } from "../campaignContext";
import { homeRulesOf } from "../campaignContext";

export type Command =
  | { readonly type: "hire"; readonly recruitId: string }
  | { readonly type: "heal"; readonly fighterId: string }
  | { readonly type: "raise"; readonly improvementId: string }
  /** Pulls an improvement down for good, and sells what is left of it. */
  | { readonly type: "tearDown"; readonly improvementId: string }
  /** Has an improvement gone as if it had never been, with nothing gained by it: for whoever makes the game. */
  | { readonly type: "removeImprovement"; readonly improvementId: string }
  | { readonly type: "goTo"; readonly phase: "camp" | "board" | "map" }
  | { readonly type: "chooseMission"; readonly missionId: string }
  /** Opens the way down to a level of hell with the relic it takes. */
  | { readonly type: "openWay"; readonly levelId: string }
  | { readonly type: "toggleMuster"; readonly fighterId: string }
  /** The team sets out into battle, with the dice as they lie. */
  | { readonly type: "joinBattle"; readonly dice: number }
  | { readonly type: "recordBattle"; readonly report: BattleReport }
  | { readonly type: "enterCamp" }
  | { readonly type: "grantFunds"; readonly amount: number }
  /** Every status the fighter is to have from now on, and no other. */
  | { readonly type: "setStatuses"; readonly fighterId: string; readonly statusIds: readonly string[] }
  /** Every milestone the band is to have from now on, such as a relic or a mission done, and no other. */
  | { readonly type: "setMilestones"; readonly milestoneIds: readonly string[] }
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

/** There has to be something of an improvement in the camp, be it still being built, to take it away. */
export function requireStanding(state: CampaignState, improvementId: string, context: CampaignContext): Refusal | null {
  const rules = homeRulesOf(context, state);
  if (!rules.definition(improvementId)) return { code: "unknownImprovement", improvementId };
  return rules.level(state.home, improvementId) > 0 ? null : { code: "notBuilt", improvementId };
}

/** While the band owes its fighters wages, it neither hires nor builds. */
export function requireNoWagesOwed(state: CampaignState): Refusal | null {
  const amount = wagesOwed(state.warband.fighters);
  return amount > 0 ? { code: "wagesOwed", amount } : null;
}

export function requireFunds(state: CampaignState, cost: number): Refusal | null {
  return state.funds >= cost ? null : { code: "insufficientFunds", cost, balance: state.funds };
}
