import type { CampaignState, LedgerEntry } from "../../domain/model/campaign";
import type { Fighter } from "../../domain/model/fighter";
import type { ImprovementDefinition, ImprovementEffect } from "../../domain/model/home";
import type { RecruitType } from "../../domain/model/warband";
import type { EffectCategory } from "../../domain/rules/effects";
import type { CampaignContext } from "../campaignContext";
import { warbandTypeOf } from "../campaignContext";
import { figureOf } from "../figures";
import { fighterCapacity, healCost, hireCost } from "../queries";
import type { ActionModel, BadgeModel, CampScreenModel, ImprovementCardModel, ImprovementStatus, LedgerModel, RosterRowModel } from "./viewModel";
import { abilityName, capitalised, describeRefusal, fighterName, improvementName, injuryName, lootName, money, plural, signed } from "./words";

export function campModel(state: CampaignState, context: CampaignContext): CampScreenModel {
  const skin = context.theme.skin;
  const capacity = fighterCapacity(context, state);
  const homeCapacity = context.homeRules.capacity(state.home);
  return {
    kind: "camp",
    warbandType: state.warband.typeId,
    homeName: skin.homeName,
    tagline: skin.homeTagline,
    legend: (["roster", "ability", "home"] as const).map((category) => categoryBadge(category, context)),
    rosterHeading: skin.rosterHeading,
    placesLabel: `${state.warband.fighters.length} of ${capacity} places`,
    freePlaces: Math.max(0, capacity - state.warband.fighters.length),
    roster: state.warband.fighters.map((fighter) => rosterRow(fighter, state, context)),
    hires: hireableRecruits(state, context).map((recruit) => hireAction(recruit, capacity, state, context)),
    improvements: context.homeRules.improvements().map((improvement) => improvementCard(improvement, state, context)),
    capacityLabel: homeCapacity ? `${homeCapacity.used} of ${homeCapacity.budget} ${context.theme.home.capacity?.name ?? ""}`.trim() : null,
    ledger: ledgerModel(state, context),
    stash: state.warband.stash.map((item) => ({ name: lootName(context, item.lootId), amount: `×${item.amount}` })),
    toMuster: {
      label: `To the ${skin.phaseNames.muster.toLowerCase()}`,
      intent: { type: "goTo", phase: "muster" },
      enabled: state.warband.fighters.some((fighter) => context.ruleset.muster.isEligible(fighter)),
      reason: "Nobody is fit to fight.",
    },
    toGames: { label: "Your games", intent: { type: "toGames" }, enabled: true, reason: null },
  };
}

function rosterRow(fighter: Fighter, state: CampaignState, context: CampaignContext): RosterRowModel {
  const recruit = warbandTypeOf(context, state.warband.typeId).recruits.find((r) => r.id === fighter.recruitId);
  const injuries = fighter.lastingInjuries.map((id) => injuryName(context, id).toLowerCase());
  const recovering = fighter.condition.kind === "recovering" ? injuryName(context, fighter.condition.injuryId).toLowerCase() : null;
  return {
    fighterId: fighter.id,
    name: fighter.name,
    figure: figureOf(fighter.name, recruit ?? { name: fighter.recruitId, hireable: true }),
    recovering: fighter.condition.kind === "recovering",
    detail: [recruit?.name ?? fighter.recruitId, ...injuries, ...(recovering ? [recovering] : [])].join(" · "),
    badge: badgeFor(fighter, state),
    action: healAction(fighter, state, context),
  };
}

function badgeFor(fighter: Fighter, state: CampaignState): BadgeModel | null {
  if (fighter.condition.kind === "recovering") {
    return { text: `Misses ${plural(fighter.condition.battlesToMiss, "battle", "battles")}`, tone: "ember" };
  }
  if (state.ledger.entries.some((entry) => entry.kind === "hire" && entry.subjectId === fighter.id)) {
    return { text: "Hired", tone: "green" };
  }
  return { text: `${fighter.experience} XP`, tone: "muted" };
}

function healAction(fighter: Fighter, state: CampaignState, context: CampaignContext): ActionModel | null {
  const cost = healCost(context, state, fighter);
  if (cost === null) return null;
  return fundedAction(`Heal · ${money(cost, context)}`, { type: "heal", fighterId: fighter.id }, cost, state, context);
}

function hireableRecruits(state: CampaignState, context: CampaignContext): readonly RecruitType[] {
  return warbandTypeOf(context, state.warband.typeId).recruits.filter((recruit) => recruit.hireable);
}

function hireAction(recruit: RecruitType, capacity: number, state: CampaignState, context: CampaignContext): ActionModel {
  const cost = hireCost(context, state, recruit);
  const label = `Hire a ${recruit.name.toLowerCase()} · ${money(cost, context)}`;
  if (state.warband.fighters.length >= capacity) {
    return {
      label,
      intent: { type: "hire", recruitId: recruit.id },
      enabled: false,
      reason: describeRefusal({ code: "rosterFull", capacity }, state, context),
    };
  }
  return fundedAction(label, { type: "hire", recruitId: recruit.id }, cost, state, context);
}

function fundedAction(label: string, intent: ActionModel["intent"], cost: number, state: CampaignState, context: CampaignContext): ActionModel {
  const enabled = state.funds >= cost;
  return {
    label,
    intent,
    enabled,
    reason: enabled ? null : describeRefusal({ code: "insufficientFunds", cost, balance: state.funds }, state, context),
  };
}

function improvementCard(improvement: ImprovementDefinition, state: CampaignState, context: CampaignContext): ImprovementCardModel {
  const rules = context.homeRules;
  const level = rules.level(state.home, improvement.id);
  const maxLevel = improvement.levels.length;
  const check = rules.check(state.home, improvement.id);
  const status = statusOf(level, maxLevel, rules.isDormant(state.home, improvement.id), check.refusals.length > 0);
  const current = improvement.levels[level - 1];
  const shown = current ?? improvement.levels[0];
  const firstRefusal = check.refusals[0];
  return {
    improvementId: improvement.id,
    name: improvement.name,
    kindName: improvement.kindName,
    status,
    level,
    maxLevel,
    levelLabel: levelLabel(status, level, maxLevel),
    tags: effectTags(shown?.effects ?? [], context),
    summary: shown?.summary ?? "",
    next: nextLine(status, level, check.nextLevel?.summary ?? null, firstRefusal ? describeRefusal(firstRefusal, state, context) : null),
    upkeepLabel: `Upkeep ${current ? rules.improvementUpkeep(state.home, improvement.id) : (shown?.upkeep ?? 0)}`,
    action: improvementAction(
      improvement,
      level,
      check.nextLevel?.cost ?? null,
      firstRefusal ? describeRefusal(firstRefusal, state, context) : null,
      state,
      context,
    ),
  };
}

function statusOf(level: number, maxLevel: number, dormant: boolean, blocked: boolean): ImprovementStatus {
  if (dormant) return "dormant";
  if (level >= maxLevel) return "complete";
  if (level === 0) return blocked ? "locked" : "unbuilt";
  return "built";
}

function levelLabel(status: ImprovementStatus, level: number, maxLevel: number): string {
  if (status === "unbuilt" || status === "locked") return "Not built";
  const label = `Level ${level} of ${maxLevel}`;
  return status === "dormant" ? `${label} · dormant` : label;
}

function nextLine(status: ImprovementStatus, level: number, nextSummary: string | null, blockedBy: string | null): string | null {
  if (status === "locked" || status === "dormant") return blockedBy;
  if (status === "built" && nextSummary) return `Level ${level + 1}: ${nextSummary}`;
  return null;
}

function improvementAction(
  improvement: ImprovementDefinition,
  level: number,
  cost: number | null,
  blockedBy: string | null,
  state: CampaignState,
  context: CampaignContext,
): ActionModel | null {
  if (cost === null) return null;
  const label = `${level === 0 ? "Build" : "Raise"} · ${money(cost, context)}`;
  const intent = { type: "raise", improvementId: improvement.id } as const;
  if (blockedBy) return { label, intent, enabled: false, reason: blockedBy };
  return fundedAction(label, intent, cost, state, context);
}

function effectTags(effects: readonly ImprovementEffect[], context: CampaignContext): BadgeModel[] {
  const tags = effects.map((effect) => {
    const badge = categoryBadge(context.effects.categoryOf(effect.kind), context);
    const ability = effect.params["abilityId"];
    return typeof ability === "string" ? { ...badge, text: `${badge.text} · ${abilityName(context, ability)}` } : badge;
  });
  return tags.filter((tag, index) => tags.findIndex((other) => other.text === tag.text) === index);
}

function categoryBadge(category: EffectCategory, context: CampaignContext): BadgeModel {
  switch (category) {
    case "roster":
      return { text: "Roster change", tone: "green" };
    case "ability":
      return { text: "Ability", tone: "gold" };
    case "home":
      return { text: `${context.theme.skin.homeShortName} only`, tone: "muted" };
  }
}

function ledgerModel(state: CampaignState, context: CampaignContext): LedgerModel {
  return {
    heading: "Ledger",
    rows: [
      { label: "When you arrived", amount: String(state.ledger.opening), tone: "plain" },
      ...state.ledger.entries.map((entry) => ({
        label: ledgerLabel(entry, state, context),
        amount: signed(entry.amount),
        tone: entry.amount < 0 ? ("ember" as const) : ("green" as const),
      })),
    ],
    totalLabel: "In the coffer now",
    total: String(state.funds),
    note: `Next upkeep: ${money(context.homeRules.upkeep(state.home), context)}, after your next battle.`,
  };
}

function ledgerLabel(entry: LedgerEntry, state: CampaignState, context: CampaignContext): string {
  const subject = entry.subjectId ?? "";
  switch (entry.kind) {
    case "upkeep":
      return "Upkeep";
    case "hire":
      return `Hire ${fighterName(state, subject)}`;
    case "heal":
      return `Heal ${fighterName(state, subject)}`;
    case "raise":
      return `${capitalised(context.theme.skin.improvementNoun)}: ${improvementName(context, subject)}`;
    case "grant":
      return "Added in debug mode";
  }
}
