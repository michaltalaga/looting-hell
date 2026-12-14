import { addLedgerEntry } from "../../domain/model/campaign";
import type { Command, CommandHandler } from "./command";
import { accepted, refused, requireFunds, requirePhase } from "./command";

/** Adds an improvement to the home, or raises it a level. */
export const raise: CommandHandler<Extract<Command, { type: "raise" }>> = (state, command, context) => {
  const wrongPhase = requirePhase(state, "camp");
  if (wrongPhase) return refused(wrongPhase);
  const check = context.homeRules.check(state.home, command.improvementId);
  const [firstRefusal] = check.refusals;
  if (firstRefusal) return refused(firstRefusal);
  if (!check.nextLevel) return refused({ code: "maxLevel" });
  const cost = check.nextLevel.cost;
  const short = requireFunds(state, cost);
  if (short) return refused(short);
  const home = context.homeRules.raise(state.home, command.improvementId);
  return accepted(
    {
      ...state,
      home,
      funds: state.funds - cost,
      ledger: addLedgerEntry(state.ledger, { kind: "raise", subjectId: command.improvementId, amount: -cost }),
    },
    {
      type: "improvementRaised",
      improvementId: command.improvementId,
      level: context.homeRules.level(home, command.improvementId),
      cost,
    },
  );
};
