import type { AbilitySource } from "../../domain/model/abilities";
import type { CampaignState } from "../../domain/model/campaign";
import type { Fighter } from "../../domain/model/fighter";
import type { MissionDefinition } from "../../domain/model/mission";
import type { DraftFighter, MusterDraft } from "../../domain/rules/effects";
import type { CampaignContext } from "../campaignContext";
import { wagesOf } from "../campaignContext";
import { chosenMission, previewMuster, prizeWorth, upkeepBill } from "../queries";
import type { Intent } from "./intent";
import { linedUpFighter } from "./linedUpFighter";
import { missionCard } from "./missionModel";
import type { AbilityCardModel, ActionModel, MissionCostModel, MusterChoiceModel, MusterScreenModel, RosterTableRowModel } from "./viewModel";
import { abilityName, amountOrRange, backHome, describeRefusal, fighterName, improvementName, missesMissions, money, plural, statLabel } from "./words";
import { billTotal } from "../../domain/rules/ruleset";

const NOTHING = "—";

export function musterModel(state: CampaignState, context: CampaignContext, busy: boolean): MusterScreenModel {
  const { draft } = previewMuster(context, state);
  const all = previewMuster(context, { ...state, musterSelection: state.warband.fighters.map(({ id }) => id) }).draft;
  const mission = chosenMission(context, state);
  return {
    kind: "muster",
    warbandType: state.warband.typeId,
    heading: context.theme.skin.musterHeading,
    mission: mission && missionCard(mission, state, context),
    costs: costsOf(mission, state, context),
    countLabel: state.musterSelection.length === 0 ? "Click those you send" : `${state.musterSelection.length} going`,
    choices: state.warband.fighters.map((fighter) => choice(fighter, [draft, all], state, context)),
    applied: appliedFromHome(draft, state, context),
    statHeaders: context.ruleset.stats.map((stat) => stat.label),
    rows: draft.fighters.map((fighter) => tableRow(fighter, context)),
    abilities: abilityCards(draft, state, context),
    fight: fightAction("Quick battle", { type: "fight" }, state, context, busy),
    fightOnBoard: fightAction(context.theme.skin.setOutLabel, { type: "fightOnBoard" }, state, context, busy),
    back: { label: "Other missions", intent: { type: "goTo", phase: "board" }, enabled: !busy, reason: null },
    toCamp: { label: backHome(context), intent: { type: "goTo", phase: "camp" }, enabled: !busy, reason: null },
  };
}

/** A way into battle: only with fighters chosen, and not while a battle is under way. */
function fightAction(label: string, intent: Intent, state: CampaignState, context: CampaignContext, busy: boolean): ActionModel {
  const selected = state.musterSelection.length;
  return {
    label,
    intent,
    enabled: selected > 0 && !busy,
    reason: selected > 0 ? (busy ? "The battle is under way." : null) : describeRefusal({ code: "emptyMuster" }, state, context),
  };
}

/** What the mission will cost in upkeep and wages with those chosen, against what it pays on success, and what that leaves. */
function costsOf(mission: MissionDefinition | null, state: CampaignState, context: CampaignContext): MissionCostModel {
  const bill = upkeepBill(context, state, state.musterSelection);
  const due = billTotal(bill);
  const prize = mission && prizeWorth(context, state, mission);
  return {
    lines: [
      { label: `Wages · ${state.musterSelection.length} going`, amount: money(bill.wages, context) },
      { label: "Buildings", amount: money(bill.buildings, context) },
    ],
    totalLabel: "Due after, win or lose",
    total: money(due, context),
    keptLabel: "Left if you win",
    kept: prize ? `${amountOrRange(prize.least - due, prize.most - due)} ${context.theme.skin.currencyName}` : NOTHING,
    keptTone: !prize || (prize.least < due && prize.most >= due) ? "plain" : prize.least >= due ? "green" : "ember",
  };
}

/** `drafts`: the rosters to look the fighter's numbers up in, the first that has them. */
function choice(fighter: Fighter, drafts: readonly MusterDraft[], state: CampaignState, context: CampaignContext): MusterChoiceModel {
  const checked = state.musterSelection.includes(fighter.id);
  const wage = wagesOf(context, state.warband.typeId)(fighter);
  const added = wage.mission - wage.camp;
  const drafted = drafts.flatMap(({ fighters }) => fighters).find(({ id }) => id === fighter.id);
  return {
    ...linedUpFighter(fighter, state, context),
    wage: added > 0 ? `+${money(added, context)}` : "No extra cost",
    checked,
    enabled: checked || context.ruleset.muster.isEligible(fighter),
    note: fighter.condition.kind === "recovering" ? missesMissions(fighter.condition.battlesToMiss, state, context) : null,
    stats: context.ruleset.stats.map(({ id, label }) => ({ label, ...statOf(drafted ?? fighter, id) })),
    gear: (drafted?.equipment.map(({ equipmentId }) => equipmentId) ?? fighter.equipment).map((id) => equipmentName(context, id)),
    intent: { type: "toggleMuster", fighterId: fighter.id },
  };
}

/** One of somebody's numbers; a fighter who isn't drafted has nothing added to theirs. */
function statOf({ stats, statChanges = [] }: Pick<Fighter, "stats"> & Partial<Pick<DraftFighter, "statChanges">>, id: string): { readonly text: string; readonly boosted: boolean } {
  return { text: String(stats[id] ?? 0), boosted: statChanges.some((change) => change.statId === id) };
}

function equipmentName(context: CampaignContext, id: string): string {
  return context.theme.equipment.find((item) => item.id === id)?.name ?? id;
}

function tableRow(fighter: DraftFighter, context: CampaignContext): RosterTableRowModel {
  return {
    fighterId: fighter.id,
    name: fighter.name,
    values: context.ruleset.stats.map(({ id }) => statOf(fighter, id)),
    gear: fighter.equipment.map((item) => ({
      name: equipmentName(context, item.equipmentId),
      fromHome: item.fromImprovementId ? improvementName(context, item.fromImprovementId) : null,
    })),
  };
}

/** One line for every change the home made to the roster. */
function appliedFromHome(draft: MusterDraft, state: CampaignState, context: CampaignContext): string[] {
  const gear = draft.fighters.flatMap((fighter) =>
    fighter.equipment
      .filter((item) => item.fromImprovementId)
      .map((item) => `${improvementName(context, item.fromImprovementId ?? "")}: ${equipmentName(context, item.equipmentId).toLowerCase()} for ${fighter.name}`)
  );
  const stats = draft.fighters.flatMap((fighter) => fighter.statChanges.map((change) => `${improvementName(context, change.improvementId)}: ${change.amount > 0 ? "+" : ""}${change.amount} ${statLabel(context, change.statId)} for ${fighter.name}`));
  const abilities = draft.abilities
    .filter((ability) => ability.source.kind === "home")
    .map((ability) => `${sourceLabel(ability.source, state, context)}: ${abilityName(context, ability.reference.id)}`);
  return [...gear, ...stats, ...abilities];
}

/** One card for each ability, in the order the draft first has it: several fighters with Mob rush share one card that names the first. */
function abilityCards(draft: MusterDraft, state: CampaignState, context: CampaignContext): AbilityCardModel[] {
  const sources = new Map<string, string[]>();
  for (const ability of draft.abilities) sources.set(ability.reference.id, [...(sources.get(ability.reference.id) ?? []), sourceLabel(ability.source, state, context)]);
  return [...sources].map(([id, [first = "", ...others]]) => ({
    name: abilityName(context, id),
    rule: context.theme.abilities.find((a) => a.id === id)?.rule ?? "",
    source: others.length === 0 ? first : `${first} and ${plural(others.length, "other", "others")}`,
  }));
}

function sourceLabel(source: AbilitySource, state: CampaignState, context: CampaignContext): string {
  switch (source.kind) {
    case "warband":
      return "Warband";
    case "fighter":
      return fighterName(state, source.fighterId);
    case "equipment":
      return `${equipmentName(context, source.equipmentId)} · ${fighterName(state, source.fighterId)}`;
    case "home":
      return improvementName(context, source.improvementId);
  }
}
