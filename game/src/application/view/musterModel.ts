import type { AbilitySource } from "../../domain/model/abilities";
import type { CampaignState } from "../../domain/model/campaign";
import type { Fighter } from "../../domain/model/fighter";
import type { DraftFighter, MusterDraft } from "../../domain/rules/effects";
import type { CampaignContext } from "../campaignContext";
import { warbandTypeOf } from "../campaignContext";
import { previewMuster } from "../queries";
import type { Intent } from "./intent";
import type { AbilityCardModel, ActionModel, MusterChoiceModel, MusterScreenModel, RosterTableRowModel } from "./viewModel";
import { abilityName, describeRefusal, fighterName, improvementName, plural, statLabel } from "./words";

export function musterModel(state: CampaignState, context: CampaignContext, busy: boolean): MusterScreenModel {
  const { draft } = previewMuster(context, state);
  const max = context.ruleset.muster.maxFighters;
  const selected = state.musterSelection.length;
  return {
    kind: "muster",
    heading: context.theme.skin.musterHeading,
    countLabel: `${selected} of ${max} places`,
    choices: state.warband.fighters.map((fighter) => choice(fighter, state, context)),
    applied: appliedFromHome(draft, state, context),
    statHeaders: context.ruleset.stats.map((stat) => stat.label),
    rows: draft.fighters.map((fighter) => tableRow(fighter, context)),
    abilities: abilityCards(draft, state, context),
    fight: fightAction("Seal the roster and fight", { type: "fight" }, state, context, busy),
    fightOnBoard: fightAction("Fight on the hex board", { type: "fightOnBoard" }, state, context, busy),
    back: {
      label: `Back to ${context.theme.skin.phaseNames.camp.toLowerCase()}`,
      intent: { type: "goTo", phase: "camp" },
      enabled: !busy,
      reason: null,
    },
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

function choice(fighter: Fighter, state: CampaignState, context: CampaignContext): MusterChoiceModel {
  const checked = state.musterSelection.includes(fighter.id);
  const eligible = context.ruleset.muster.isEligible(fighter);
  const room = state.musterSelection.length < context.ruleset.muster.maxFighters;
  const recruit = warbandTypeOf(context, state.warband.typeId).recruits.find((r) => r.id === fighter.recruitId);
  return {
    fighterId: fighter.id,
    name: fighter.name,
    detail: recruit?.name ?? fighter.recruitId,
    checked,
    enabled: checked || (eligible && room),
    note: fighter.condition.kind === "recovering" ? `Misses ${plural(fighter.condition.battlesToMiss, "battle", "battles")}` : null,
    intent: { type: "toggleMuster", fighterId: fighter.id },
  };
}

function tableRow(fighter: DraftFighter, context: CampaignContext): RosterTableRowModel {
  return {
    fighterId: fighter.id,
    name: fighter.name,
    values: context.ruleset.stats.map((stat) => ({
      text: String(fighter.stats[stat.id] ?? 0),
      boosted: fighter.statChanges.some((change) => change.statId === stat.id),
    })),
    gear: fighter.equipment.map((item) => ({
      name: context.theme.equipment.find((e) => e.id === item.equipmentId)?.name ?? item.equipmentId,
      fromHome: item.fromImprovementId ? improvementName(context, item.fromImprovementId) : null,
    })),
  };
}

/** One line for every change the home made to the roster. */
function appliedFromHome(draft: MusterDraft, state: CampaignState, context: CampaignContext): string[] {
  const gear = draft.fighters.flatMap((fighter) =>
    fighter.equipment
      .filter((item) => item.fromImprovementId)
      .map((item) => `${improvementName(context, item.fromImprovementId ?? "")}: ${(context.theme.equipment.find((e) => e.id === item.equipmentId)?.name ?? item.equipmentId).toLowerCase()} for ${fighter.name}`)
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
      return `${context.theme.equipment.find((e) => e.id === source.equipmentId)?.name ?? source.equipmentId} · ${fighterName(state, source.fighterId)}`;
    case "home":
      return improvementName(context, source.improvementId);
  }
}
