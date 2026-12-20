import type { DomainEvent } from "../../domain/events";
import type { Ledger } from "../../domain/model/campaign";
import { addLedgerEntry, openLedger } from "../../domain/model/campaign";
import type { HomeState } from "../../domain/model/home";
import type { HomeRules } from "../../domain/rules/homeRules";
import { billTotal } from "../../domain/rules/ruleset";
import { homeRulesOf } from "../campaignContext";
import { upkeepBill } from "../queries";
import type { Command, CommandHandler } from "./command";
import { accepted, refused, requirePhase } from "./command";

/**
 * Leaves the aftermath for home, a mission later: upkeep falls due (the buildings' keep and every
 * fighter's wage, higher for those who went), buildings under way get a mission nearer done, and a new ledger opens.
 */
export const enterCamp: CommandHandler<Extract<Command, { type: "enterCamp" }>> = (state, _command, context) => {
  const wrongPhase = requirePhase(state, "aftermath");
  if (wrongPhase) return refused(wrongPhase);
  const rules = homeRulesOf(context, state);
  const sent = state.lastAftermath?.fighters.map((fighter) => fighter.fighterId) ?? [];
  const billFor = (home: HomeState) => upkeepBill(context, { ...state, home }, sent, state.battlesSinceUpkeep);
  const settlement = context.ruleset.arrears.settle({
    funds: state.funds,
    home: state.home,
    homeRules: rules,
    dueFor: (home) => billTotal(billFor(home)),
  });
  const wages = Math.min(billFor(settlement.home).wages, settlement.paid);
  const ledger = withCharge(withCharge(openLedger(state.funds), "upkeep", settlement.paid - wages), "wages", wages);
  const lowered: DomainEvent[] = settlement.lowered.map((improvementId) => ({
    type: "improvementLowered",
    improvementId,
    level: rules.level(settlement.home, improvementId),
  }));
  const home = rules.afterMission(settlement.home);
  return accepted(
    {
      ...state,
      home,
      funds: state.funds - settlement.paid,
      ledger,
      phase: "camp",
      battlesSinceUpkeep: 0,
    },
    ...lowered,
    ...finished(settlement.home, home, rules),
    { type: "upkeepCharged", amount: settlement.paid },
    { type: "phaseChanged", phase: "camp" },
  );
};

function withCharge(ledger: Ledger, kind: "upkeep" | "wages", amount: number): Ledger {
  return amount > 0 ? addLedgerEntry(ledger, { kind, subjectId: null, amount: -amount }) : ledger;
}

/** The buildings whose newest level stood up during the mission. */
function finished(before: HomeState, after: HomeState, rules: HomeRules): DomainEvent[] {
  return rules
    .improvements()
    .filter((improvement) => rules.missionsToBuild(before, improvement.id) > 0 && rules.missionsToBuild(after, improvement.id) === 0)
    .map((improvement) => ({ type: "improvementFinished", improvementId: improvement.id, level: rules.level(after, improvement.id) }));
}
