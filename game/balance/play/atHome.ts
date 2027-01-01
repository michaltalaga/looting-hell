import { homeRulesOf, warbandTypeOf } from "../../src/application/campaignContext.ts";
import { raiseCheck } from "../../src/application/campGrowth.ts";
import type { Command } from "../../src/application/commands/command.ts";
import { fighterCapacity, hireCost } from "../../src/application/queries.ts";
import { wagesOwed } from "../../src/domain/model/fighter.ts";
import { HABITS } from "../player/habits.ts";
import type { Seat } from "../player/seat.ts";
import type { HomeTale } from "./job.ts";
import type { Campaign } from "./onAMission.ts";
import { goldIn } from "./onAMission.ts";

/** Far more than anybody does between two missions: a player who goes on longer has lost their mind. */
const MOST_ERRANDS = 500;

/** Has the player do all they want to do at home, and tells how they found the band and what they did. */
export function spendAtHome(seat: () => Seat, { context, session }: Campaign): HomeTale {
  const { state } = session;
  const { fighters } = state.warband;
  const counted = state.ledger.entries.length;
  const done: Command[] = [];
  const goesOn = () => HABITS.some((habit) => habit.wishes(seat()).some((command) => session.dispatch(command).ok && done.push(command) > 0));
  while (goesOn()) if (done.length > MOST_ERRANDS) throw new Error(`There is no end to what the player does at home, such as ${JSON.stringify(done.at(-1))}`);
  const prices = pricesOfWhatIsLeft({ context, session });
  return {
    funds: state.funds,
    owed: wagesOwed(fighters),
    fighters: fighters.length,
    hurt: fighters.filter((fighter) => !context.ruleset.muster.isEligible(fighter)).length,
    hired: done.flatMap((command) => (command.type === "hire" ? [command.recruitId] : [])),
    raised: done.flatMap((command) => (command.type === "raise" ? [command.improvementId] : [])),
    gold: goldIn(session.state.ledger.entries.slice(counted)),
    stillToBuy: prices.length > 0 ? { price: Math.max(...prices), funds: session.state.funds } : null,
  };
}

/** What everything costs that the band could still buy, had it the gold: buildings, and fighters while there is a place for one. */
function pricesOfWhatIsLeft({ context, session: { state } }: Pick<Campaign, "context" | "session">): readonly number[] {
  const levels = homeRulesOf(context, state).improvements().flatMap(({ id }) => {
    const { nextLevel, refusals } = raiseCheck(context, state, id);
    return nextLevel && refusals.length === 0 ? [nextLevel.cost] : [];
  });
  const recruits = state.warband.fighters.length < fighterCapacity(context, state) ? warbandTypeOf(context, state.warband.typeId).recruits.filter(({ hireable }) => hireable) : [];
  return [...levels, ...recruits.map((recruit) => hireCost(context, state, recruit))];
}
