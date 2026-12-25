import type { CampaignState } from "../../domain/model/campaign";
import type { Fighter } from "../../domain/model/fighter";
import type { ImprovementDefinition, ImprovementEffect } from "../../domain/model/home";
import { without } from "../../domain/model/home";
import type { DeadFighter, RecruitType } from "../../domain/model/warband";
import type { EffectCategory } from "../../domain/rules/effects";
import type { CampaignContext } from "../campaignContext";
import type { FighterStatus } from "../debug/fighterStatuses";
import type { ImprovementTool } from "../debug/improvementTools";
import { homeRulesOf, wagesOf, warbandTypeOf } from "../campaignContext";
import { fighterCapacity, healCost, hireCost, missionsOffered } from "../queries";
import { READY, wagesOwed } from "../../domain/model/fighter";
import { linedUpFighter } from "./linedUpFighter";
import { missionCard } from "./missionModel";
import type { ActionModel, BadgeModel, CampScreenModel, HireModel, ImprovementCardModel, ImprovementStatus, RosterRowModel, StatusModel, TearDownModel } from "./viewModel";
import { abilityName, describeRefusal, missesMissions, missionName, money, plural, signed } from "./words";
import type { Wage } from "../../domain/model/warband";

/** What the player may do in camp by hand, to test the game. */
export interface CampAids {
  /** The statuses they may give a fighter, if any. */
  readonly statuses?: readonly FighterStatus[];
  /** What they may do to an improvement, if anything. */
  readonly improvementTools?: readonly ImprovementTool[];
}

export function campModel(state: CampaignState, context: CampaignContext, { statuses = [], improvementTools = [] }: CampAids = {}): CampScreenModel {
  const skin = context.theme.skin;
  const rules = homeRulesOf(context, state);
  const capacity = fighterCapacity(context, state);
  return {
    kind: "camp",
    warbandType: state.warband.typeId,
    homeName: skin.homeName,
    tagline: skin.homeTagline,
    legend: (["roster", "ability", "home"] as const).map((category) => categoryBadge(category, context)),
    bandLabel: `${state.warband.fighters.length} of ${capacity} places`,
    roster: state.warband.fighters.map((fighter) => rosterRow(fighter, statuses, state, context)),
    dead: (state.warband.dead ?? []).map((fighter) => deadRow(fighter, statuses, state, context)),
    hires: hireableRecruits(state, context).map((recruit) => hireModel(recruit, capacity, state, context)),
    improvements: rules.improvements().map((improvement) => improvementCard(improvement, improvementTools, state, context)),
    missions: missionsOffered(context, state).map((mission) => missionCard(mission, state, context)),
    toMissions: { label: "Missions", intent: { type: "goTo", phase: "board" }, enabled: true, reason: null },
  };
}

/** "Paid 1 in camp, 4 gold on a mission", or that the fighter takes no wage. */
export function wageWords(wage: Wage, context: CampaignContext): string {
  if (wage.camp === 0 && wage.mission === 0) return "Takes no wage";
  return `Paid ${wage.camp} in camp, ${money(wage.mission, context)} on a mission`;
}

function rosterRow(fighter: Fighter, statuses: readonly FighterStatus[], state: CampaignState, context: CampaignContext): RosterRowModel {
  const lined = linedUpFighter(fighter, state, context);
  return {
    ...lined,
    wage: wageWords(wagesOf(context, state.warband.typeId)(fighter), context),
    owed: (fighter.owed ?? 0) > 0,
    detail: [lined.figure.role, ...lined.wounds].join(" · "),
    badge: badgeFor(fighter, state, context),
    action: healAction(fighter, state, context),
    statuses: statuses.map((status) => statusModel(status, fighter, state, context)),
    dead: false,
  };
}

/** One of the dead as they were in good health, and how they died: neither paid nor healed any more. What had yet to mend is over with; what stayed with them for good is still theirs. */
function deadRow(fighter: DeadFighter, statuses: readonly FighterStatus[], state: CampaignState, context: CampaignContext): RosterRowModel {
  const row = rosterRow({ ...fighter, condition: READY }, [], state, context);
  return {
    ...row,
    dead: true,
    wage: deathWords(fighter, context),
    owed: false,
    badge: { text: "Dead", tone: "ember" },
    action: null,
    // Whoever is brought back has the wounds they died with again.
    statuses: statuses.map((status) => statusModel(status, fighter, state, context)),
  };
}

/** "Fell in battle 7, Rob the toll-gate, with 12 XP". */
function deathWords({ fellIn, experience }: DeadFighter, context: CampaignContext): string {
  const mission = fellIn?.missionId ? `, ${missionName(context, fellIn.missionId)}` : "";
  return `${fellIn ? `Fell in battle ${fellIn.battle}${mission},` : "Died"} with ${experience} XP`;
}

function statusModel(status: FighterStatus, fighter: Fighter, state: CampaignState, context: CampaignContext): StatusModel {
  const refusal = status.refusal(fighter, state, context);
  return {
    id: status.id,
    label: status.name,
    isOn: status.isOn(fighter, state),
    slot: status.slot ?? null,
    outcome: status.outcome(fighter, state, context),
    enabled: refusal === null,
    reason: refusal && describeRefusal(refusal, state, context),
  };
}

function badgeFor(fighter: Fighter, state: CampaignState, context: CampaignContext): BadgeModel | null {
  if (fighter.condition.kind === "recovering") {
    return { text: missesMissions(fighter.condition.battlesToMiss, state, context), tone: "ember" };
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

/** How much of a building is up while so many of the missions it takes are left: work begins before the first of them. */
function raisedSoFar(missionsLeft: number, missions: number): number {
  return 1 - missionsLeft / (Math.max(missions, missionsLeft) + 1);
}

function improvementCard(improvement: ImprovementDefinition, tools: readonly ImprovementTool[], state: CampaignState, context: CampaignContext): ImprovementCardModel {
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
    raised: raisedSoFar(missionsLeft, current?.buildMissions ?? 0),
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
    tearDown: level > 0 ? tearDownModel(improvement, state, context) : null,
    tools: tools.flatMap((tool) => tool(improvement, state, context) ?? []),
  };
}

function tearDownModel({ id: improvementId }: ImprovementDefinition, state: CampaignState, context: CampaignContext): TearDownModel {
  const rules = homeRulesOf(context, state);
  const salvage = rules.salvage(state.home, improvementId);
  const label = "Tear down";
  return {
    label,
    outcome: [salvage > 0 ? `What is left of it sells for ${money(salvage, context)}. It cost ${rules.cost(state.home, improvementId)}.` : "Nothing of it can be sold.", ...lostWith(improvementId, state, context)].join(" "),
    action: { label: salvage > 0 ? `${label} · ${signed(salvage)} ${context.theme.skin.currencyName}` : label, intent: { type: "tearDown", improvementId }, enabled: true, reason: null },
  };
}

/** What else goes with an improvement, in words: the work of those that need it, and room to hire. */
function lostWith(improvementId: string, state: CampaignState, context: CampaignContext): readonly string[] {
  const rules = homeRulesOf(context, state);
  const after = { ...state, home: without(state.home, improvementId) };
  const stopped = rules.improvements().filter(({ id }) => rules.isDormant(after.home, id) && !rules.isDormant(state.home, id));
  const capacity = fighterCapacity(context, after);
  const crowd = state.warband.fighters.length;
  return [
    ...stopped.map(({ name }) => `${name} is of no use without it.`),
    ...(crowd > capacity && capacity < fighterCapacity(context, state) ? [`That leaves ${plural(capacity, "place", "places")} for ${crowd} fighters: all stay, but nobody new can be hired.`] : []),
  ];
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
