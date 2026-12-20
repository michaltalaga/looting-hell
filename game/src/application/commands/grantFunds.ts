import { addLedgerEntry } from "../../domain/model/campaign";
import type { Command, CommandHandler } from "./command";
import { accepted, refused } from "./command";

/** Adds funds out of nothing, in any phase, noted in the ledger: how debug mode gives a tester gold. */
export const grantFunds: CommandHandler<Extract<Command, { type: "grantFunds" }>> = (state, command) => {
  const { amount } = command;
  if (!Number.isSafeInteger(amount) || amount <= 0) return refused({ code: "invalidAmount", amount });
  return accepted(
    {
      ...state,
      funds: state.funds + amount,
      ledger: addLedgerEntry(state.ledger, { kind: "grant", subjectId: null, amount }),
    },
    { type: "fundsGranted", amount },
  );
};
