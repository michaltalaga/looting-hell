import { addLedgerEntry } from "../../domain/model/campaign";
import { READY } from "../../domain/model/fighter";
import { findFighter, replaceFighter } from "../../domain/model/warband";
import { healCost } from "../queries";
import type { Command, CommandHandler } from "./command";
import { accepted, refused, requireFunds, requirePhase } from "./command";

/** Pays to get a recovering fighter ready for the next battle. */
export const heal: CommandHandler<Extract<Command, { type: "heal" }>> = (state, command, context) => {
  const wrongPhase = requirePhase(state, "camp");
  if (wrongPhase) return refused(wrongPhase);
  const fighter = findFighter(state.warband, command.fighterId);
  if (!fighter) return refused({ code: "unknownFighter", fighterId: command.fighterId });
  if (fighter.condition.kind !== "recovering") return refused({ code: "notRecovering", fighterId: fighter.id });
  const cost = healCost(context, state, fighter);
  if (cost === null) return refused({ code: "notHealable", fighterId: fighter.id });
  const short = requireFunds(state, cost);
  if (short) return refused(short);
  return accepted(
    {
      ...state,
      warband: replaceFighter(state.warband, { ...fighter, condition: READY }),
      funds: state.funds - cost,
      ledger: addLedgerEntry(state.ledger, { kind: "heal", subjectId: fighter.id, amount: -cost }),
    },
    { type: "fighterHealed", fighterId: fighter.id, cost },
  );
};
