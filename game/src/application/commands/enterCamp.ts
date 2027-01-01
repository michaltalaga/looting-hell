import type { StateEvent } from "../../domain/events";
import type { Fighter } from "../../domain/model/fighter";
import type { HomeState } from "../../domain/model/home";
import type { HomeRules } from "../../domain/rules/homeRules";
import type { WagePayment } from "../../domain/rules/ruleset";
import { homeRulesOf } from "../campaignContext";
import { grownMeanwhile } from "../campGrowth";
import { upkeepBill, wagesDue } from "../queries";
import type { Command, CommandHandler } from "./command";
import { accepted, refused, requirePhase } from "./command";

/**
 * Leaves the aftermath for home, a mission later: upkeep falls due. The buildings' keep is paid first
 * (a building the coffer can't keep loses a level); then every fighter's wage, higher for those who went,
 * with whatever they were owed before. What the coffer can't pay is owed to them. Buildings under way get a
 * mission nearer done, the camp has grown meanwhile, and a new ledger opens.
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
  const { fighters } = state.warband;
  const wages = new Map(wagesDue(context, state, sent, state.battlesSinceUpkeep).map(({ fighterId, amount }) => [fighterId, amount]));
  const due = fighters.map(({ id: fighterId, owed = 0 }) => ({ fighterId, amount: (wages.get(fighterId) ?? 0) + owed }));
  const payment = context.ruleset.wages.pay(state.funds - settlement.paid, due);
  return accepted(
    state,
    { type: "ledgerOpened" },
    ...settlement.lowered.map((improvementId) => ({ type: "improvementLowered" as const, improvementId, level: rules.level(settlement.home, improvementId) })),
    ...spent("upkeep", settlement.paid),
    ...spent("wages", payment.paid),
    ...debts(fighters, payment),
    ...building(settlement.home, rules),
    ...grownMeanwhile(context, { ...state, home: settlement.home }),
    { type: "phaseChanged", phase: "camp" },
  );
};

function spent(reason: "upkeep" | "wages", amount: number): StateEvent[] {
  return amount > 0 ? [{ type: "fundsSpent", amount, reason, subjectId: null }] : [];
}

/** What each fighter is still owed after the pay, for those whose debt it changed. */
function debts(fighters: readonly Fighter[], payment: WagePayment): StateEvent[] {
  return fighters
    .map((fighter) => ({ before: fighter.owed ?? 0, fighterId: fighter.id, amount: payment.owed.get(fighter.id) ?? 0 }))
    .filter(({ before, amount }) => amount !== before)
    .map(({ fighterId, amount }) => ({ type: "wagesOwed", fighterId, amount }));
}

/** The buildings under way: each a mission nearer done, or standing. */
function building(home: HomeState, rules: HomeRules): StateEvent[] {
  const after = rules.afterMission(home);
  return rules
    .improvements()
    .filter(({ id }) => rules.missionsToBuild(home, id) > 0)
    .map(({ id: improvementId }) => {
      const missionsLeft = rules.missionsToBuild(after, improvementId);
      return missionsLeft > 0 ? { type: "improvementBuilt", improvementId, missionsLeft } : { type: "improvementFinished", improvementId, level: rules.level(after, improvementId) };
    });
}
