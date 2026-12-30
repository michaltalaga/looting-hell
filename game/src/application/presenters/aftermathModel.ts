import type { AftermathRecord, BattleOutcome, FighterAftermath } from "../../domain/model/aftermath";
import type { CampaignState } from "../../domain/model/campaign";
import { isMissionDone } from "../../domain/model/aftermath";
import { leaderTypeOf } from "../../domain/model/warband";
import type { InjuryOutcome } from "../../domain/rules/ruleset";
import type { CampaignContext } from "../campaignContext";
import { warbandTypeOf } from "../campaignContext";
import { drolleriesNow } from "../drolleries/drolleries";
import { upkeepBill } from "../queries";
import { SHOW_LAST_BATTLE } from "../statistics/statisticsModel";
import type { AftermathScreenModel, FallenModel, Fate, VeteranModel } from "../view/viewModel";
import { bandRows } from "./campModel";
import { clientModel } from "./clientModel";
import { customsModel } from "./customsModel";
import { figureInBand } from "./figures";
import { growthModel } from "./growthModel";
import { lootLine } from "./lootLine";
import { whoIsSeen } from "./whoIsSeen";
import { abilityName, backHome, fighterName, injuryName, missesMissions, missionName, money, plural, signed, statLabel } from "./words";

const TITLES: Readonly<Record<BattleOutcome, string>> = { won: "Victory", lost: "Driven off", draw: "Stalemate" };
const VERBS: Readonly<Record<BattleOutcome, string>> = { won: "Beat", lost: "Lost to", draw: "Drew with" };
const NOTHING = "—";
/** The fates from the gravest to the lightest. */
const GRAVEST_FIRST: readonly Fate[] = ["dead", "scarred", "wounded", "recovered"];

export function aftermathModel(state: CampaignState, context: CampaignContext, detailsOpen = false): AftermathScreenModel {
  const record = state.lastAftermath;
  if (!record) throw new Error("The aftermath screen needs a recorded battle");
  const fell = record.fighters.filter((fighter) => fighter.takenOutBy !== null);
  const stood = record.fighters.filter((fighter) => fighter.takenOutBy === null);
  const client = clientModel(record, context);
  const bill = upkeepBill(context, state, record.fighters.map((fighter) => fighter.fighterId), state.battlesSinceUpkeep);
  return {
    kind: "aftermath",
    battleId: record.reportId,
    warbandType: state.warband.typeId,
    title: TITLES[record.outcome],
    mission: record.missionId ? { missionId: record.missionId, name: missionName(context, record.missionId) } : null,
    outcome: record.outcome,
    summary: `${VERBS[record.outcome]} ${record.opponentName} after ${plural(record.rounds, "round", "rounds")}.`,
    cards: cardsOf(record, state, context),
    battlefield: record.locationTag,
    abilities: record.abilitiesUsed.map((use) => ({
      name: abilityName(context, use.abilityId),
      when: `round ${use.round}`,
    })),
    underdog: underdogLine(record, context),
    fellLabel: fell.length > 0 ? `${fell.length} of ${record.fighters.length} fell` : "Nobody fell",
    discovery: record.foundWay ? "They found a way further down" : null,
    succession: successionOf(record, state, context),
    fallen: fell.map((fighter) => fallen(fighter, state, context)).toSorted((a, b) => GRAVEST_FIRST.indexOf(a.fate) - GRAVEST_FIRST.indexOf(b.fate)),
    standing: stood.map((fighter) => veteran(fighter, state, context)),
    loot: record.loot.map((line) => lootLine(line, record, client, context)),
    client,
    total: { label: "Gained on this mission", funds: record.fundsGained, currency: context.theme.skin.currencyName, ifNothing: wonThere(record, context) ?? "Nothing was carried off" },
    upkeepNote: `Upkeep for this mission, ${money(bill.buildings + bill.wages, context)} (wages ${money(bill.wages, context)}, buildings ${money(bill.buildings, context)}), is paid at ${context.theme.skin.homeShortName.toLowerCase()}.`,
    details: {
      open: { label: "Details", intent: { type: "showDetails" }, enabled: true, reason: null },
      close: { label: "Close", intent: { type: "closeDetails" }, enabled: true, reason: null },
      isOpen: detailsOpen,
    },
    statistics: SHOW_LAST_BATTLE,
    customs: customsModel(state, context),
    drolleries: drolleriesNow(state, context),
    continue: {
      label: record.missionId !== undefined && record.missionId === context.missions.opening?.id ? context.theme.skin.firstCampLabel : backHome(context),
      intent: { type: "enterCamp" },
      enabled: true,
      reason: null,
    },
  };
}

/** What is theirs now that they have won there: whoever of theirs they brought home, or what the mission says. */
function wonThere(record: AftermathRecord, context: CampaignContext): string | undefined {
  const { outcome, missionId, patient } = record;
  if (patient && isMissionDone(record)) return `${patient.name} is home`;
  return outcome === "won" && missionId ? context.missions.mission(missionId)?.won : undefined;
}

/** The camp's cards of those who fought. */
function cardsOf(record: AftermathRecord, state: CampaignState, context: CampaignContext): AftermathScreenModel["cards"] {
  const fought = new Set(record.fighters.map(({ fighterId }) => fighterId));
  const { roster, dead } = bandRows(state, context);
  return [...roster, ...dead].filter(({ fighterId }) => fought.has(fighterId)).map((row) => ({ ...row, action: null }));
}

function underdogLine(record: AftermathRecord, context: CampaignContext): AftermathScreenModel["underdog"] {
  const bonus = record.underdog;
  if (!bonus) return null;
  return `Your warband was weaker by ${bonus.ratingGap} rating, so it takes bigger rewards: ${money(bonus.funds, context)} and ${signed(bonus.experience)} experience for every fighter who fought.`;
}

function successionOf(record: AftermathRecord, state: CampaignState, context: CampaignContext): AftermathScreenModel["succession"] {
  const role = leaderTypeOf(warbandTypeOf(context, state.warband.typeId))?.name;
  if (record.newLeaderId === undefined || !role) return null;
  return `${fighterName(state, record.newLeaderId)} takes over as ${role}`;
}

function veteran(fighter: FighterAftermath, state: CampaignState, context: CampaignContext): VeteranModel {
  const { recruitId = "", leadsAs } = fighter;
  return {
    fighterId: fighter.fighterId,
    name: fighter.name,
    ...whoIsSeen({ ...fighter, recruitId }),
    figure: figureInBand(fighter.name, { recruitId, ...(leadsAs === undefined ? {} : { leadsAs }) }, warbandTypeOf(context, state.warband.typeId)),
    growth: growthModel(fighter, state, context),
  };
}

function fallen(fighter: FighterAftermath, state: CampaignState, context: CampaignContext): FallenModel {
  const outcome: InjuryOutcome = context.ruleset.injuries.find((injury) => injury.id === fighter.injuryId)?.outcome ?? { kind: "recovered" };
  const ailment = fighter.swappedFor === undefined ? undefined : context.theme.mixUp?.ailment;
  return {
    ...veteran(fighter, state, context),
    ...fateOf(outcome, state, context),
    scar: outcome.kind === "lasting" ? fighter.injuryId : null,
    verdict: ailment ?? (fighter.injuryId ? injuryName(context, fighter.injuryId) : NOTHING),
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
