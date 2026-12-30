import { findRecruit } from "../../domain/model/warband";
import { warbandTypeOf } from "../campaignContext";
import { nameForHire, newFighter } from "../fighterFactory";
import { fighterCapacity, hireCost } from "../queries";
import type { Command, CommandHandler } from "./command";
import { accepted, refused, requireFunds, requireNoWagesOwed, requirePhase } from "./command";

/** Hires a new fighter at home, if there is a free place, no wages are owed and the funds suffice. */
export const hire: CommandHandler<Extract<Command, { type: "hire" }>> = (state, command, context) => {
  const wrongPhase = requirePhase(state, "camp");
  if (wrongPhase) return refused(wrongPhase);
  const type = warbandTypeOf(context, state.warband.typeId);
  const recruit = findRecruit(type, command.recruitId);
  if (!recruit || !recruit.hireable) return refused({ code: "notHireable", recruitId: command.recruitId });
  const capacity = fighterCapacity(context, state);
  if (state.warband.fighters.length >= capacity) return refused({ code: "rosterFull", capacity });
  const owed = requireNoWagesOwed(state);
  if (owed) return refused(owed);
  const cost = hireCost(context, state, recruit);
  const short = requireFunds(state, cost);
  if (short) return refused(short);
  const fighter = newFighter(state.warband, recruit, nameForHire(type, state.warband), context.ruleset.advancement);
  return accepted(state, { type: "fighterHired", fighter }, { type: "fundsSpent", amount: cost, reason: "hire", subjectId: fighter.id });
};
