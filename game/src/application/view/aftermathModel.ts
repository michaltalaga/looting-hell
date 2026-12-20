import type { AftermathRecord, BattleOutcome, FighterAftermath, LootLine } from "../../domain/model/aftermath";
import type { CampaignState } from "../../domain/model/campaign";
import type { CampaignContext } from "../campaignContext";
import { upkeepBill } from "../queries";
import type { AftermathFighterRowModel, AftermathScreenModel } from "./viewModel";
import { abilityName, injuryName, lootName, missionName, money, plural, signed, statLabel } from "./words";

const TITLES: Readonly<Record<BattleOutcome, string>> = { won: "Victory", lost: "Driven off", draw: "Stalemate" };
const VERBS: Readonly<Record<BattleOutcome, string>> = { won: "Beat", lost: "Lost to", draw: "Drew with" };
const UNRECORDED_LOCATION = "Not recorded";
const NOTHING = "—";

export function aftermathModel(state: CampaignState, context: CampaignContext): AftermathScreenModel {
  const record = state.lastAftermath;
  if (!record) throw new Error("The aftermath screen needs a recorded battle");
  const takenOut = record.fighters.filter((fighter) => fighter.takenOutBy !== null).length;
  const bill = upkeepBill(context, state, record.fighters.map((fighter) => fighter.fighterId), state.battlesSinceUpkeep);
  return {
    kind: "aftermath",
    title: TITLES[record.outcome],
    mission: record.missionId ? missionName(context, record.missionId) : null,
    outcome: record.outcome,
    summary: `${VERBS[record.outcome]} ${record.opponentName} after ${plural(record.rounds, "round", "rounds")}.`,
    facts: [
      { label: "Battlefield", value: record.locationTag ?? UNRECORDED_LOCATION },
      { label: "Taken out", value: `${takenOut} of ${record.fighters.length}` },
      { label: "Loot carried off", value: String(record.loot.length) },
    ],
    abilities: record.abilitiesUsed.map((use) => ({
      name: abilityName(context, use.abilityId),
      when: `round ${use.round}`,
    })),
    underdog: underdogLine(record, context),
    fighters: record.fighters.map((fighter) => fighterRow(fighter, context)),
    loot: record.loot.map((line) => ({
      name: lootName(context, line.lootId),
      detail: `${line.reward ? "Mission prize · " : ""}${lootFate(line, context)}`,
      amount: line.funds > 0 ? signed(line.funds) : NOTHING,
    })),
    totalLabel: "Gained on this mission",
    total: money(record.fundsGained, context),
    upkeepNote: `Upkeep for this mission, ${money(bill.buildings + bill.wages, context)} (wages ${bill.wages}, buildings ${bill.buildings}), is paid at ${context.theme.skin.homeShortName.toLowerCase()}.`,
    continue: {
      label: `Back to ${context.theme.skin.phaseNames.camp.toLowerCase()}`,
      intent: { type: "enterCamp" },
      enabled: true,
      reason: null,
    },
  };
}

/** Where a line of loot went: coin into the coffer, a thing sold (or, in an older save, stashed). */
function lootFate(line: LootLine, context: CampaignContext): string {
  const kind = context.theme.loot.find((loot) => loot.id === line.lootId)?.kind;
  if (kind === "currency") return "Into the coffer";
  return line.funds > 0 ? `Sold, ×${line.amount}` : `To the stash, ×${line.amount}`;
}

function underdogLine(record: AftermathRecord, context: CampaignContext): AftermathScreenModel["underdog"] {
  const bonus = record.underdog;
  if (!bonus) return null;
  return {
    amount: `${signed(bonus.funds)} ${context.theme.skin.currencyName}`,
    text: `Your warband was weaker by ${bonus.ratingGap} rating, so it takes bigger rewards: ${money(bonus.funds, context)} and ${signed(bonus.experience)} experience for every fighter who fought.`,
  };
}

function fighterRow(fighter: FighterAftermath, context: CampaignContext): AftermathFighterRowModel {
  return {
    fighterId: fighter.fighterId,
    name: fighter.name,
    takenOut: fighter.takenOutBy ? `By ${fighter.takenOutBy}` : "Stood to the end",
    injury: fighter.injuryId ? injuryName(context, fighter.injuryId) : NOTHING,
    experience: signed(fighter.experienceGained),
    ...resultOf(fighter, context),
  };
}

function resultOf(fighter: FighterAftermath, context: CampaignContext): Pick<AftermathFighterRowModel, "result" | "tone"> {
  if (fighter.died) return { result: "Dead", tone: "ember" };
  const outcome = context.ruleset.injuries.find((injury) => injury.id === fighter.injuryId)?.outcome;
  if (outcome?.kind === "missBattles") return { result: `Misses ${plural(outcome.battles, "mission", "missions")}`, tone: "ember" };
  if (outcome?.kind === "lasting") {
    return { result: `${signed(outcome.amount)} ${statLabel(context, outcome.statId)}, for good`, tone: "ember" };
  }
  if (fighter.advances.length > 0) {
    const gains = fighter.advances.map((advance) => `${signed(advance.amount)} ${statLabel(context, advance.statId)}`);
    return { result: `Advance: ${gains.join(", ")}`, tone: "gold" };
  }
  return { result: NOTHING, tone: "muted" };
}
