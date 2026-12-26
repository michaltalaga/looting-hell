import type { AftermathRecord, BattleOutcome, FighterAftermath, LootLine } from "../../domain/model/aftermath";
import type { CampaignState } from "../../domain/model/campaign";
import type { CampaignContext } from "../campaignContext";
import { upkeepBill } from "../queries";
import { warbandTypeOf } from "../campaignContext";
import { figureInBand } from "../figures";
import { leaderTypeOf } from "../../domain/model/warband";
import type { InjuryOutcome } from "../../domain/rules/ruleset";
import { SHOW_LAST_BATTLE } from "../statistics/statisticsModel";
import { growthModel } from "./growthModel";
import type { AftermathScreenModel, FallenModel, Fate, VeteranModel } from "./viewModel";
import { abilityName, backHome, fighterName, injuryName, lootName, missesMissions, missionName, money, plural, signed, signedMoney, statLabel } from "./words";

const TITLES: Readonly<Record<BattleOutcome, string>> = { won: "Victory", lost: "Driven off", draw: "Stalemate" };
const VERBS: Readonly<Record<BattleOutcome, string>> = { won: "Beat", lost: "Lost to", draw: "Drew with" };
const NOTHING = "—";
/** The fates from the gravest to the lightest. */
const GRAVEST_FIRST: readonly Fate[] = ["dead", "scarred", "wounded", "recovered"];

export function aftermathModel(state: CampaignState, context: CampaignContext): AftermathScreenModel {
  const record = state.lastAftermath;
  if (!record) throw new Error("The aftermath screen needs a recorded battle");
  const fell = record.fighters.filter((fighter) => fighter.takenOutBy !== null);
  const stood = record.fighters.filter((fighter) => fighter.takenOutBy === null);
  const bill = upkeepBill(context, state, record.fighters.map((fighter) => fighter.fighterId), state.battlesSinceUpkeep);
  return {
    kind: "aftermath",
    battleId: record.reportId,
    warbandType: state.warband.typeId,
    title: TITLES[record.outcome],
    mission: record.missionId ? missionName(context, record.missionId) : null,
    outcome: record.outcome,
    summary: `${VERBS[record.outcome]} ${record.opponentName} after ${plural(record.rounds, "round", "rounds")}.`,
    battlefield: record.locationTag,
    abilities: record.abilitiesUsed.map((use) => ({
      name: abilityName(context, use.abilityId),
      when: `round ${use.round}`,
    })),
    underdog: underdogLine(record, context),
    fellLabel: fell.length > 0 ? `${fell.length} of ${record.fighters.length} fell` : "Nobody fell",
    succession: successionOf(record, state, context),
    fallen: fell.map((fighter) => fallen(fighter, state, context)).toSorted((a, b) => GRAVEST_FIRST.indexOf(a.fate) - GRAVEST_FIRST.indexOf(b.fate)),
    standing: stood.map((fighter) => veteran(fighter, state, context)),
    loot: record.loot.map((line) => ({
      lootId: line.lootId,
      isCoin: isCoin(line, context),
      pieces: line.amount,
      funds: line.funds,
      name: lootName(context, line.lootId),
      detail: `${line.reward ? "Mission prize · " : ""}${lootFate(line, context)}`,
      amount: line.funds > 0 ? signedMoney(line.funds, context) : NOTHING,
    })),
    total: { label: "Gained on this mission", funds: record.fundsGained, currency: context.theme.skin.currencyName },
    upkeepNote: `Upkeep for this mission, ${money(bill.buildings + bill.wages, context)} (wages ${money(bill.wages, context)}, buildings ${money(bill.buildings, context)}), is paid at ${context.theme.skin.homeShortName.toLowerCase()}.`,
    statistics: SHOW_LAST_BATTLE,
    continue: {
      label: backHome(context),
      intent: { type: "enterCamp" },
      enabled: true,
      reason: null,
    },
  };
}

/** Where a line of loot went: coin into the coffer, a thing sold (or, in an older save, stashed). */
function lootFate(line: LootLine, context: CampaignContext): string {
  if (isCoin(line, context)) return "Into the coffer";
  return line.funds > 0 ? `Sold, ×${line.amount}` : `To the stash, ×${line.amount}`;
}

function isCoin(line: LootLine, context: CampaignContext): boolean {
  return context.theme.loot.find((loot) => loot.id === line.lootId)?.kind === "currency";
}

function underdogLine(record: AftermathRecord, context: CampaignContext): AftermathScreenModel["underdog"] {
  const bonus = record.underdog;
  if (!bonus) return null;
  return {
    amount: signedMoney(bonus.funds, context),
    text: `Your warband was weaker by ${bonus.ratingGap} rating, so it takes bigger rewards: ${money(bonus.funds, context)} and ${signed(bonus.experience)} experience for every fighter who fought.`,
  };
}

function successionOf(record: AftermathRecord, state: CampaignState, context: CampaignContext): AftermathScreenModel["succession"] {
  const role = leaderTypeOf(warbandTypeOf(context, state.warband.typeId))?.name;
  if (record.newLeaderId === undefined || !role) return null;
  return `${fighterName(state, record.newLeaderId)} takes over as ${role}`;
}

function veteran(fighter: FighterAftermath, state: CampaignState, context: CampaignContext): VeteranModel {
  const { recruitId = "", leadsAs, lastingInjuries = [] } = fighter;
  return {
    fighterId: fighter.fighterId,
    name: fighter.name,
    recruitId,
    lastingInjuries,
    figure: figureInBand(fighter.name, { recruitId, ...(leadsAs === undefined ? {} : { leadsAs }) }, warbandTypeOf(context, state.warband.typeId)),
    growth: growthModel(fighter, state, context),
  };
}

function fallen(fighter: FighterAftermath, state: CampaignState, context: CampaignContext): FallenModel {
  const outcome: InjuryOutcome = context.ruleset.injuries.find((injury) => injury.id === fighter.injuryId)?.outcome ?? { kind: "recovered" };
  return {
    ...veteran(fighter, state, context),
    ...fateOf(outcome, state, context),
    scar: outcome.kind === "lasting" ? fighter.injuryId : null,
    verdict: fighter.injuryId ? injuryName(context, fighter.injuryId) : NOTHING,
  };
}

function fateOf(outcome: InjuryOutcome, state: CampaignState, context: CampaignContext): Pick<FallenModel, "fate" | "consequence"> {
  switch (outcome.kind) {
    case "dead":
      return { fate: "dead", consequence: "Gone for good" };
    case "lasting":
      return { fate: "scarred", consequence: `${signed(outcome.amount)} ${statLabel(context, outcome.statId)}, for good` };
    case "missBattles":
      return { fate: "wounded", consequence: missesMissions(outcome.battles, state, context) };
    case "recovered":
      return { fate: "recovered", consequence: "Ready to fight again" };
  }
}
