import type { CampaignState, LedgerEntry } from "../../domain/model/campaign";
import type { Fighter } from "../../domain/model/fighter";
import type { ImprovementDefinition, ImprovementEffect } from "../../domain/model/home";
import type { RecruitType } from "../../domain/model/warband";
import type { EffectCategory } from "../../domain/rules/effects";
import type { CampaignContext } from "../campaignContext";
import { homeRulesOf, wagesOf, warbandTypeOf } from "../campaignContext";
import { figureOf } from "../figures";
import { fighterCapacity, healCost, hireCost, missionsOffered, upkeepBill } from "../queries";
import { wagesOwed } from "../../domain/model/fighter";
import { missionCard } from "./missionModel";
import type { ActionModel, BadgeModel, CampScreenModel, HireModel, ImprovementCardModel, ImprovementStatus, LedgerModel, MissionCardModel, RosterRowModel } from "./viewModel";
import { abilityName, capitalised, describeRefusal, fighterName, improvementName, injuryName, lootName, money, plural, signed } from "./words";
import type { Wage } from "../../domain/model/warband";
import type { MissionDefinition } from "../../domain/model/mission";

export function campModel(state: CampaignState, context: CampaignContext): CampScreenModel {
  const skin = context.theme.skin;
  const rules = homeRulesOf(context, state);
  const homeCapacity = rules.capacity(state.home);
  const capacity = fighterCapacity(context, state);
  return {
    kind: "camp",
    warbandType: state.warband.typeId,
    homeName: skin.homeName,
    tagline: skin.homeTagline,
    legend: (["roster", "ability", "home"] as const).map((category) => categoryBadge(category, context)),
    rosterHeading: skin.rosterHeading,
    bandLabel: `${state.warband.fighters.length} of ${capacity} places`,
    freePlaces: Math.max(0, capacity - state.warband.fighters.length),
    roster: state.warband.fighters.map((fighter) => rosterRow(fighter, state, context)),
    hires: hireableRecruits(state, context).map((recruit) => hireModel(recruit, capacity, state, context)),
    improvements: rules.improvements().map((improvement) => improvementCard(improvement, state, context)),
    capacityLabel: homeCapacity ? `${homeCapacity.used} of ${homeCapacity.budget} ${context.theme.home.capacity?.name ?? ""}`.trim() : null,
    ledger: ledgerModel(state, context),
    stash: state.warband.stash.map((item) => ({ name: lootName(context, item.lootId), amount: `×${item.amount}` })),
    missionsHeading: "Missions",
    missions: missionsOffered(context, state).map((mission) => missionOnOffer(mission, state, context)),
    toGames: { label: "Your games", intent: { type: "toGames" }, enabled: true, reason: null },
  };
}

function missionOnOffer(mission: MissionDefinition, state: CampaignState, context: CampaignContext): MissionCardModel {
  const anyoneFit = state.warband.fighters.some((fighter) => context.ruleset.muster.isEligible(fighter));
  return missionCard(mission, state, context, {
    label: "Choose who goes",
    intent: { type: "chooseMission", missionId: mission.id },
    enabled: anyoneFit,
    reason: anyoneFit ? null : "Nobody is fit to fight.",
  });
}

/** "Paid 1 in camp, 4 gold on a mission", or that the fighter takes no wage. */
export function wageWords(wage: Wage, context: CampaignContext): string {
  if (wage.camp === 0 && wage.mission === 0) return "Takes no wage";
  return `Paid ${wage.camp} in camp, ${money(wage.mission, context)} on a mission`;
}

function rosterRow(fighter: Fighter, state: CampaignState, context: CampaignContext): RosterRowModel {
  const recruit = warbandTypeOf(context, state.warband.typeId).recruits.find((r) => r.id === fighter.recruitId);
  const injuries = fighter.lastingInjuries.map((id) => injuryName(context, id).toLowerCase());
  const recovering = fighter.condition.kind === "recovering" ? injuryName(context, fighter.condition.injuryId).toLowerCase() : null;
  return {
    fighterId: fighter.id,
    recruitId: fighter.recruitId,
    name: fighter.name,
    wage: wageWords(wagesOf(context, state.warband.typeId)(fighter), context),
    figure: figureOf(fighter.name, recruit ?? { name: fighter.recruitId, hireable: true }),
    recovering: fighter.condition.kind === "recovering",
    owed: (fighter.owed ?? 0) > 0,
    level: `Level ${fighter.advances + 1}`,
    wounds: [...(recovering ? [recovering] : []), ...injuries],
    detail: [recruit?.name ?? fighter.recruitId, ...injuries, ...(recovering ? [recovering] : [])].join(" · "),
    badge: badgeFor(fighter, state, context),
    action: healAction(fighter, state, context),
  };
}

function badgeFor(fighter: Fighter, state: CampaignState, context: CampaignContext): BadgeModel | null {
  if (fighter.condition.kind === "recovering") {
    return { text: `Misses ${plural(fighter.condition.battlesToMiss, "mission", "missions")}`, tone: "ember" };
  }
  if (fighter.owed) return { text: `Owed ${money(fighter.owed, context)}`, tone: "ember" };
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

function hireModel(recruit: RecruitType, capacity: number, state: CampaignState, context: CampaignContext): HireModel {
  const cost = hireCost(context, state, recruit);
  const label = `Hire a ${recruit.name.toLowerCase()} · ${money(cost, context)}`;
  const intent = { type: "hire", recruitId: recruit.id } as const;
  const full = state.warband.fighters.length >= capacity ? describeRefusal({ code: "rosterFull", capacity }, state, context) : null;
  const blockedBy = full ?? debtReason(state, context);
  return {
    action: blockedBy ? { label, intent, enabled: false, reason: blockedBy } : fundedAction(label, intent, cost, state, context),
    wage: wageWords(recruit.wage ?? context.theme.wage, context),
  };
}

/** Why the band can't hire or build while it owes wages, or null when it owes none. */
function debtReason(state: CampaignState, context: CampaignContext): string | null {
  const amount = wagesOwed(state.warband.fighters);
  return amount > 0 ? describeRefusal({ code: "wagesOwed", amount }, state, context) : null;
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
  const rules = homeRulesOf(context, state);
  const level = rules.level(state.home, improvement.id);
  const maxLevel = improvement.levels.length;
  const check = rules.check(state.home, improvement.id);
  const missionsLeft = rules.missionsToBuild(state.home, improvement.id);
  const status = missionsLeft > 0 ? "building" : statusOf(level, maxLevel, rules.isDormant(state.home, improvement.id), check.refusals.length > 0);
  const current = improvement.levels[level - 1];
  const shown = current ?? improvement.levels[0];
  const firstRefusal = check.refusals[0];
  return {
    improvementId: improvement.id,
    name: improvement.name,
    kindName: improvement.kindName,
    origin: improvement.warbands ? `${state.warband.name}'s own` : "Shared",
    status,
    level,
    maxLevel,
    levelLabel: status === "building" ? `Level ${level} of ${maxLevel} · ready after ${plural(missionsLeft, "mission", "missions")}` : levelLabel(status, level, maxLevel),
    tags: effectTags(shown?.effects ?? [], context),
    summary: shown?.summary ?? "",
    next: nextLine(status, level, check.nextLevel?.summary ?? null, firstRefusal ? describeRefusal(firstRefusal, state, context) : null),
    upkeepLabel: `Upkeep ${current ? rules.improvementUpkeep(state.home, improvement.id) : (shown?.upkeep ?? 0)} a mission`,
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
  if (status === "locked" || status === "dormant" || status === "building") return blockedBy;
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
  const reason = blockedBy ?? debtReason(state, context);
  if (reason) return { label, intent, enabled: false, reason };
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
  const everyone = state.warband.fighters.map((fighter) => fighter.id);
  const allStay = upkeepBill(context, state, []);
  const allGo = upkeepBill(context, state, everyone);
  const owed = wagesOwed(state.warband.fighters);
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
    note: [
      `Each mission costs ${money(allStay.buildings, context)} for the buildings, and ${allStay.wages}${allGo.wages > allStay.wages ? `–${allGo.wages}` : ""} in wages by who goes.`,
      ...(owed > 0 ? [`Your fighters are owed ${money(owed, context)}: it is paid first after the next mission, and until then nobody is hired and nothing is built.`] : []),
    ].join(" "),
  };
}

function ledgerLabel(entry: LedgerEntry, state: CampaignState, context: CampaignContext): string {
  const subject = entry.subjectId ?? "";
  switch (entry.kind) {
    case "upkeep":
      return "Upkeep";
    case "wages":
      return "Wages";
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
