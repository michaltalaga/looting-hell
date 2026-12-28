import type { BattleEncounter } from "../domain/contracts/battleEncounter";
import type { BattleReadyRoster, RosterFighter } from "../domain/contracts/battleReadyRoster";
import type { CampaignState } from "../domain/model/campaign";
import type { Fighter } from "../domain/model/fighter";
import { READY } from "../domain/model/fighter";
import type { FoeType } from "../domain/model/foe";
import type { Household } from "../domain/model/battlefield";
import { lootWorth } from "../domain/model/loot";
import type { MissionDefinition, RewardLine } from "../domain/model/mission";
import type { RecruitType, Wage } from "../domain/model/warband";
import type { EffectHooks, MusterDraft } from "../domain/rules/effects";
import { rosterFromDraft } from "../domain/rules/roster";
import type { UpkeepBill, UpkeepContext, WageDue } from "../domain/rules/ruleset";
import type { CampaignContext } from "./campaignContext";
import { homeRulesOf, wagesOf, warbandTypeOf } from "./campaignContext";

/** Every active home effect of the campaign's warband folded into one set of hooks. */
export function hooksFor(context: CampaignContext, state: CampaignState): EffectHooks {
  return context.effects.hooksFor(homeRulesOf(context, state).activeEffects(state.home));
}

/** How many fighters the band may keep: its own base, and the places its buildings add. */
export function fighterCapacity(context: CampaignContext, state: CampaignState): number {
  return hooksFor(context, state).capacity(warbandTypeOf(context, state.warband.typeId).baseCapacity);
}

export function hireCost(context: CampaignContext, state: CampaignState, recruit: RecruitType): number {
  return hooksFor(context, state).recruitCost(recruit.cost, recruit);
}

/** The price of healing a fighter now, or null if they need no healing or can't be healed. */
export function healCost(context: CampaignContext, state: CampaignState, fighter: Fighter): number | null {
  const base = context.ruleset.healing.baseCost(fighter);
  return base === null ? null : hooksFor(context, state).healCost(base);
}

/** How many missions a wound that takes so many to mend keeps a fighter from: fewer with a field hospital. */
export function missionsMissed(context: CampaignContext, state: CampaignState, battlesToMiss: number): number {
  return Math.ceil(battlesToMiss / hooksFor(context, state).recovery(context.ruleset.healing.mendedPerMission));
}

/** What upkeep will cost after a mission that these fighters go on: buildings' keep and everyone's wages. */
export function upkeepBill(context: CampaignContext, state: CampaignState, sent: readonly string[], missions = 1): UpkeepBill {
  return context.ruleset.upkeep.bill(upkeepContext(context, state, sent, missions));
}

/** Each fighter's pay for the missions gone on, before what they were owed already. */
export function wagesDue(context: CampaignContext, state: CampaignState, sent: readonly string[], missions = 1): readonly WageDue[] {
  return context.ruleset.upkeep.wagesDue(upkeepContext(context, state, sent, missions));
}

function upkeepContext(context: CampaignContext, state: CampaignState, sent: readonly string[], missions: number): UpkeepContext {
  return {
    home: state.home,
    homeRules: homeRulesOf(context, state),
    missions,
    fighters: state.warband.fighters,
    sent,
    wageOf: paidAsSent(wagesOf(context, state.warband.typeId), state),
  };
}

/** In the aftermath, a fighter is paid at the wage they were sent at: a level gained on the mission, or the band taken over after it, changes their pay from the next one. */
function paidAsSent(wageOf: (fighter: Fighter) => Wage, state: CampaignState): (fighter: Fighter) => Wage {
  const record = state.phase === "aftermath" ? state.lastAftermath : null;
  if (!record) return wageOf;
  const gained = new Map(record.fighters.map((entry) => [entry.fighterId, entry.advances.length]));
  return (fighter) => {
    const { leadsAs, ...rest } = fighter;
    const led = leadsAs !== undefined && fighter.id !== record.newLeaderId;
    return wageOf({ ...rest, ...(led ? { leadsAs } : {}), advances: Math.max(0, fighter.advances - (gained.get(fighter.id) ?? 0)) });
  };
}

/** The special missions on offer to the campaign's warband. */
export function missionsOffered(context: CampaignContext, state: CampaignState): readonly MissionDefinition[] {
  return context.missions.missionsFor(state.warband);
}

/** The raids it may go on now: one for each district of hell that it gets to. */
export function raidsOffered(context: CampaignContext, state: CampaignState): readonly MissionDefinition[] {
  return context.hell.knownTo(state.warband).levels.flatMap(({ districts }) => districts.map(({ raid }) => raid));
}

/** The mission chosen for the next fight; a game saved before missions goes on the first one offered. */
export function chosenMission(context: CampaignContext, state: CampaignState): MissionDefinition | null {
  const chosen = state.missionId ? context.missions.mission(state.missionId) : undefined;
  return chosen ?? missionsOffered(context, state)[0] ?? null;
}

/** What a mission's prize may be worth in the funds, at its least and at its most, after home effects. */
export function prizeWorth(context: CampaignContext, state: CampaignState, mission: MissionDefinition): { readonly least: number; readonly most: number } {
  const hooks = hooksFor(context, state);
  const worth = (amountOf: (line: RewardLine) => number) =>
    mission.reward.reduce((total, line) => {
      const loot = context.theme.loot.find((candidate) => candidate.id === line.lootId);
      return loot ? total + hooks.lootValue(lootWorth(loot, amountOf(line)), loot) : total;
    }, 0);
  return { least: worth((line) => line.min), most: worth((line) => line.max) };
}

/** The nearest gold that what a hoard comes to is told in, as nobody has counted it. */
const ROUGHLY = 10;

/** What a hoard comes to in the funds, after home effects, if all of it is carried out: roughly, as what there is of it is thrown for. */
export function hoardWorth(context: CampaignContext, state: CampaignState, { count, goods }: Household): number {
  const hooks = hooksFor(context, state);
  const worthOf = ({ loot: lootId, amount }: Household["goods"][number]) => {
    const loot = context.theme.loot.find(({ id }) => id === lootId);
    return loot ? hooks.lootValue(lootWorth(loot, amount ? (amount.min + amount.max) / 2 : 1), loot) : 0;
  };
  const weight = goods.reduce((total, good) => total + good.weight, 0);
  const usual = goods.reduce((total, good) => total + (good.weight / weight) * worthOf(good), 0);
  return Math.round((usual * (count.min + count.max)) / 2 / ROUGHLY) * ROUGHLY;
}

/** How much is known of missions' guards: 0 is a rough word from the road; a scout's report is more. */
export function intelLevel(context: CampaignContext, state: CampaignState): number {
  return hooksFor(context, state).intel(0);
}

export interface MusterPreview {
  readonly draft: MusterDraft;
  readonly roster: BattleReadyRoster;
}

/** The roster the battle would receive now, plus the draft that still knows its sources. */
export function previewMuster(context: CampaignContext, state: CampaignState): MusterPreview {
  const type = warbandTypeOf(context, state.warband.typeId);
  const base = context.ruleset.muster.draft(state.warband, state.musterSelection, type, context.theme.equipment);
  const draft = hooksFor(context, state).muster(base, { stats: context.ruleset.stats });
  const chosen = state.warband.fighters.filter((fighter) => draft.fighters.some((f) => f.id === fighter.id));
  const roster = rosterFromDraft(draft, state.warband, context.ruleset.rating.rate(chosen));
  return { draft, roster };
}

/** One of the theme's foes by its id. */
export function foeOf(context: CampaignContext, foeId: string): FoeType {
  const foe = context.theme.foes.find((candidate) => candidate.id === foeId);
  if (!foe) throw new Error(`Theme "${context.theme.id}" has no foe "${foeId}"`);
  return foe;
}

/** The fight a mission leads to, as the battle receives it: its guards, rated by the same rule as the warband, on its own kinds of battlefield. */
export function encounterOf(context: CampaignContext, mission: MissionDefinition): BattleEncounter {
  const guards: Fighter[] = mission.guards.groups.flatMap((group, groupIndex) => {
    const { id: recruitId, name, stats, equipment } = foeOf(context, group.foe);
    return Array.from({ length: group.count }, (_, index) => ({
      id: guardId(groupIndex, index),
      name,
      recruitId,
      stats,
      equipment,
      abilities: [],
      experience: 0,
      advances: 0,
      condition: READY,
      lastingInjuries: [],
    }));
  });
  const fighters: RosterFighter[] = guards.map(({ id, name, recruitId, stats, equipment }) => ({ id, name, recruitId, stats, equipment }));
  return { name: mission.name, opposition: { name: mission.guards.name, rating: context.ruleset.rating.rate(guards), fighters }, terrains: mission.terrains ?? [], ...(mission.size ? { size: mission.size } : {}), ...(mission.hoard ? { hoard: mission.hoard } : {}), ...objectiveIn(mission) };
}

/** What a mission is about, with whom to kill picked out among its guards. */
function objectiveIn({ objective, guards }: MissionDefinition): Pick<BattleEncounter, "objective"> {
  if (objective?.type !== "kill") return objective ? { objective } : {};
  const group = guards.groups.findIndex(({ foe }) => foe === objective.foe);
  return group < 0 ? {} : { objective: { type: "kill", fighterId: guardId(group, 0), name: objective.name } };
}

const guardId = (group: number, index: number): string => `guard-${group + 1}-${index + 1}`;
