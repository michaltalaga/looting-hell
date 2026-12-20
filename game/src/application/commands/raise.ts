import { addLedgerEntry } from "../../domain/model/campaign";
import { homeRulesOf } from "../campaignContext";
import type { Command, CommandHandler } from "./command";
import { accepted, refused, requireFunds, requirePhase } from "./command";

/** Adds an improvement to the home, or raises it a level. */
export const raise: CommandHandler<Extract<Command, { type: "raise" }>> = (state, command, context) => {
  const wrongPhase = requirePhase(state, "camp");
  if (wrongPhase) return refused(wrongPhase);
  const rules = homeRulesOf(context, state);
  const check = rules.check(state.home, command.improvementId);
  const [firstRefusal] = check.refusals;
  if (firstRefusal) return refused(firstRefusal);
  if (!check.nextLevel) return refused({ code: "maxLevel" });
  const cost = check.nextLevel.cost;
  const short = requireFunds(state, cost);
  if (short) return refused(short);
  const home = rules.raise(state.home, command.improvementId);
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
      level: rules.level(home, command.improvementId),
      cost,
    },
  );
};
