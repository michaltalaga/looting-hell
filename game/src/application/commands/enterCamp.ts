import type { DomainEvent } from "../../domain/events";
import type { Ledger } from "../../domain/model/campaign";
import { addLedgerEntry, openLedger } from "../../domain/model/campaign";
import type { Fighter } from "../../domain/model/fighter";
import type { HomeState } from "../../domain/model/home";
import type { HomeRules } from "../../domain/rules/homeRules";
import type { WagePayment } from "../../domain/rules/ruleset";
import { homeRulesOf } from "../campaignContext";
import { upkeepBill, wagesDue } from "../queries";
import type { Command, CommandHandler } from "./command";
import { accepted, refused, requirePhase } from "./command";

/**
 * Leaves the aftermath for home, a mission later: upkeep falls due. The buildings' keep is paid first
 * (a building the coffer can't keep loses a level); then every fighter's wage, higher for those who went,
 * with whatever they were owed before. What the coffer can't pay is owed to them. Buildings under way get a
 * mission nearer done, and a new ledger opens.
 */
export const enterCamp: CommandHandler<Extract<Command, { type: "enterCamp" }>> = (state, _command, context) => {
  const wrongPhase = requirePhase(state, "aftermath");
  if (wrongPhase) return refused(wrongPhase);
  const rules = homeRulesOf(context, state);
  const sent = state.lastAftermath?.fighters.map((fighter) => fighter.fighterId) ?? [];
  const settlement = context.ruleset.arrears.settle({
    funds: state.funds,
    home: state.home,
    homeRules: rules,
    dueFor: (home) => upkeepBill(context, { ...state, home }, sent, state.battlesSinceUpkeep).buildings,
  });
  const owedBefore = new Map(state.warband.fighters.map((fighter) => [fighter.id, fighter.owed ?? 0]));
  const due = wagesDue(context, state, sent, state.battlesSinceUpkeep).map((wage) => ({ ...wage, amount: wage.amount + (owedBefore.get(wage.fighterId) ?? 0) }));
  const payment = context.ruleset.wages.pay(state.funds - settlement.paid, due);
  const ledger = withCharge(withCharge(openLedger(state.funds), "upkeep", settlement.paid), "wages", payment.paid);
  const lowered: DomainEvent[] = settlement.lowered.map((improvementId) => ({
    type: "improvementLowered",
    improvementId,
    level: rules.level(settlement.home, improvementId),
  }));
  const home = rules.afterMission(settlement.home);
  const paid = settlement.paid + payment.paid;
  return accepted(
    {
      ...state,
      home,
      warband: { ...state.warband, fighters: state.warband.fighters.map((fighter) => withOwed(fighter, payment)) },
      funds: state.funds - paid,
      ledger,
      phase: "camp",
      battlesSinceUpkeep: 0,
    },
    ...lowered,
    ...finished(settlement.home, home, rules),
    { type: "upkeepCharged", amount: paid },
    { type: "phaseChanged", phase: "camp" },
  );
};

function withCharge(ledger: Ledger, kind: "upkeep" | "wages", amount: number): Ledger {
  return amount > 0 ? addLedgerEntry(ledger, { kind, subjectId: null, amount: -amount }) : ledger;
}

/** The fighter with what they are still owed after the pay, if anything. */
function withOwed(fighter: Fighter, payment: WagePayment): Fighter {
  const { owed: _before, ...rest } = fighter;
  const owed = payment.owed.get(fighter.id) ?? 0;
  return owed > 0 ? { ...rest, owed } : rest;
}

/** The buildings whose newest level stood up during the mission. */
function finished(before: HomeState, after: HomeState, rules: HomeRules): DomainEvent[] {
  return rules
    .improvements()
    .filter((improvement) => rules.missionsToBuild(before, improvement.id) > 0 && rules.missionsToBuild(after, improvement.id) === 0)
    .map((improvement) => ({ type: "improvementFinished", improvementId: improvement.id, level: rules.level(after, improvement.id) }));
}
