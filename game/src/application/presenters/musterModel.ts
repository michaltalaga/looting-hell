import type { AbilitySource } from "../../domain/model/abilities";
import type { CampaignState } from "../../domain/model/campaign";
import type { Fighter } from "../../domain/model/fighter";
import type { MissionDefinition } from "../../domain/model/mission";
import type { DraftFighter, MusterDraft } from "../../domain/rules/effects";
import { billTotal } from "../../domain/rules/ruleset";
import type { CampaignContext } from "../campaignContext";
import { wagesOf } from "../campaignContext";
import { drolleriesNow } from "../drolleries/drolleries";
import { chosenMission, hoardWorth, previewMuster, prizeWorth, upkeepBill } from "../queries";
import type { Intent } from "../view/intent";
import type { AbilityCardModel, ActionModel, MissionCostModel, MusterChoiceModel, MusterScreenModel, RosterTableRowModel } from "../view/viewModel";
import { leaveFor } from "./commandAction";
import { statsOf } from "./fighterFacts";
import { bedNote, linedUpFighter } from "./linedUpFighter";
import { missionCard } from "./missionModel";
import { abilitiesOf, abilityName, amountOrRange, backHome, equipmentName, fighterName, improvementName, money, plural, statLabel } from "./words";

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
    ask: state.musterSelection.length === 0 ? "Click those you send" : null,
    choices: state.warband.fighters.map((fighter) => choice(fighter, [draft, all], state, context)),
    applied: appliedFromHome(draft, state, context),
    statHeaders: context.ruleset.stats.map((stat) => stat.label),
    rows: draft.fighters.map((fighter) => tableRow(fighter, context)),
    abilities: abilityCards(draft, state, context),
    fight: fightAction("Quick battle", { type: "fight" }, state, context, busy),
    fightOnBoard: fightAction(context.theme.skin.setOutLabel, { type: "fightOnBoard" }, state, context, busy),
    toCamp: { label: backHome(context), intent: { type: "goTo", phase: "camp" }, enabled: !busy, reason: null },
    drolleries: drolleriesNow(state, context),
  };
}

/** A way into battle: only as the command that joins it allows, and not while a battle is under way. */
function fightAction(label: string, intent: Intent, state: CampaignState, context: CampaignContext, busy: boolean): ActionModel {
  const leave = leaveFor({ type: "joinBattle", dice: 0 }, state, context);
  return { label, intent, ...(leave.enabled && busy ? { enabled: false, reason: "The battle is under way." } : leave) };
}

/** What the mission will cost in upkeep and wages with those chosen, against what it pays on success, or what there is to be carried out, and what that leaves. */
function costsOf(mission: MissionDefinition | null, state: CampaignState, context: CampaignContext): MissionCostModel {
  const bill = upkeepBill(context, state, state.musterSelection);
  const due = billTotal(bill);
  const hoard = mission?.hoard;
  const prize = mission && (hoard ? { least: hoardWorth(context, state, hoard), most: hoardWorth(context, state, hoard) } : prizeWorth(context, state, mission));
  return {
    lines: [
      { label: `Wages · ${state.musterSelection.length} going`, amount: money(bill.wages, context) },
      { label: "Buildings", amount: money(bill.buildings, context) },
    ],
    totalLabel: "Due after, win or lose",
    total: money(due, context),
    keptLabel: hoard ? "Left if all comes home" : "Left if you win",
    kept: prize ? `${hoard ? "about " : ""}${amountOrRange(prize.least - due, prize.most - due)} ${context.theme.skin.currencyName}` : NOTHING,
    keptTone: !prize || (prize.least < due && prize.most >= due) ? "plain" : prize.least >= due ? "green" : "ember",
  };
}

/** `drafts`: the rosters to look the fighter's numbers up in, the first that has them. */
function choice(fighter: Fighter, drafts: readonly MusterDraft[], state: CampaignState, context: CampaignContext): MusterChoiceModel {
  const intent = { type: "toggleMuster", fighterId: fighter.id } as const;
  const wage = wagesOf(context, state.warband.typeId)(fighter);
  const added = wage.mission - wage.camp;
  const drafted = drafts.flatMap(({ fighters }) => fighters).find(({ id }) => id === fighter.id);
  return {
    ...linedUpFighter(fighter, state, context),
    wage: added > 0 ? `+${money(added, context)}` : "No extra cost",
    checked: state.musterSelection.includes(fighter.id),
    enabled: leaveFor(intent, state, context).enabled,
    note: bedNote(fighter, state, context),
    stats: statsOf(drafted ?? fighter, context),
    gear: (drafted?.equipment.map(({ equipmentId }) => equipmentId) ?? fighter.equipment).map((id) => equipmentName(context, id)),
    intent,
  };
}

function tableRow(fighter: DraftFighter, context: CampaignContext): RosterTableRowModel {
  return {
    fighterId: fighter.id,
    name: fighter.name,
    values: statsOf(fighter, context),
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

/** One card for each ability, in the order the draft first has it: several fighters with Boing share one card that names the first. */
function abilityCards(draft: MusterDraft, state: CampaignState, context: CampaignContext): AbilityCardModel[] {
  const sources = new Map<string, string[]>();
  for (const ability of draft.abilities) sources.set(ability.reference.id, [...(sources.get(ability.reference.id) ?? []), sourceLabel(ability.source, state, context)]);
  return [...sources].map(([id, [first = "", ...others]]) => ({
    ...(abilitiesOf(context, draft.abilities.map(({ reference }) => reference).filter((reference) => reference.id === id))[0] ?? { name: abilityName(context, id), rule: "", from: null }),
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
