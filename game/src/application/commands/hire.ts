import { addLedgerEntry } from "../../domain/model/campaign";
import { findRecruit } from "../../domain/model/warband";
import { warbandTypeOf } from "../campaignContext";
import { enlist, nameForHire } from "../fighterFactory";
import { hireCost } from "../queries";
import type { Command, CommandHandler } from "./command";
import { accepted, refused, requireFunds, requirePhase } from "./command";

/** Hires a new fighter at home, if there are funds enough. The band has no cap: wages are its limit. */
export const hire: CommandHandler<Extract<Command, { type: "hire" }>> = (state, command, context) => {
  const wrongPhase = requirePhase(state, "camp");
  if (wrongPhase) return refused(wrongPhase);
  const type = warbandTypeOf(context, state.warband.typeId);
  const recruit = findRecruit(type, command.recruitId);
  if (!recruit || !recruit.hireable) return refused({ code: "notHireable", recruitId: command.recruitId });
  const cost = hireCost(context, state, recruit);
  const short = requireFunds(state, cost);
  if (short) return refused(short);
  const { warband, fighter } = enlist(state.warband, recruit, nameForHire(type, state.warband));
  return accepted(
    {
      ...state,
      warband,
      funds: state.funds - cost,
      ledger: addLedgerEntry(state.ledger, { kind: "hire", subjectId: fighter.id, amount: -cost }),
    },
    { type: "fighterHired", fighterId: fighter.id, cost },
  );
};
