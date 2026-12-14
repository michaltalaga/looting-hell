import type { DomainEvent } from "../../domain/events";
import { addLedgerEntry, openLedger } from "../../domain/model/campaign";
import type { Command, CommandHandler } from "./command";
import { accepted, refused, requirePhase } from "./command";

/** Leaves the aftermath for home: upkeep for the battles played falls due and a new ledger opens. */
export const enterCamp: CommandHandler<Extract<Command, { type: "enterCamp" }>> = (state, _command, context) => {
  const wrongPhase = requirePhase(state, "aftermath");
  if (wrongPhase) return refused(wrongPhase);
  const dueFor = (home: typeof state.home) =>
    context.ruleset.upkeep.amountDue({
      home,
      homeRules: context.homeRules,
      battlesSinceUpkeep: state.battlesSinceUpkeep,
    });
  const settlement = context.ruleset.arrears.settle({
    funds: state.funds,
    home: state.home,
    homeRules: context.homeRules,
    dueFor,
  });
  const opened = openLedger(state.funds);
  const ledger =
    settlement.paid > 0
      ? addLedgerEntry(opened, { kind: "upkeep", subjectId: null, amount: -settlement.paid })
      : opened;
  const lowered: DomainEvent[] = settlement.lowered.map((improvementId) => ({
    type: "improvementLowered",
    improvementId,
    level: context.homeRules.level(settlement.home, improvementId),
  }));
  return accepted(
    {
      ...state,
      home: settlement.home,
      funds: state.funds - settlement.paid,
      ledger,
      phase: "camp",
      battlesSinceUpkeep: 0,
    },
    ...lowered,
    { type: "upkeepCharged", amount: settlement.paid },
    { type: "phaseChanged", phase: "camp" },
  );
};
