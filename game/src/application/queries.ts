import type { BattleEncounter } from "../domain/contracts/battleEncounter";
import type { BattleReadyRoster, RosterFighter } from "../domain/contracts/battleReadyRoster";
import type { BattleReport } from "../domain/contracts/battleReport";
import type { CampaignState } from "../domain/model/campaign";
import type { Fighter } from "../domain/model/fighter";
import { READY } from "../domain/model/fighter";
import type { FoeType } from "../domain/model/foe";
import type { Household } from "../domain/model/battlefield";
import { lootWorth } from "../domain/model/loot";
import type { MissionDefinition, RewardLine } from "../domain/model/mission";
import { aboutPatient } from "../domain/model/mission";
import { hasPermit } from "../domain/model/permit";
import type { RecruitType, Wage, Warband } from "../domain/model/warband";
import { swappedIn } from "../domain/model/warband";
import type { EffectHooks, MusterDraft } from "../domain/rules/effects";
import { rosterFromDraft } from "../domain/rules/roster";
import type { UpkeepBill, UpkeepContext, WageDue } from "../domain/rules/ruleset";
import type { CampaignContext } from "./campaignContext";
import { isDrolleryNow } from "./drolleries/drolleries";
import { growthRulesOf, homeRulesOf, payTermsOf, wagesOf, warbandTypeOf } from "./campaignContext";
import type { BandAtHome } from "./campGrowth";
import { thingsFor } from "./campGrowth";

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
    wageOf: wageDueTo(context, state),
  };
}

/** What each fighter is due for the last mission: until the band is back in camp, whatever the ruleset makes of what it brought them. */
function wageDueTo(context: CampaignContext, { warband, phase, lastAftermath }: CampaignState): (fighter: Fighter) => Wage {
  if (phase !== "aftermath" || !lastAftermath) return wagesOf(context, warband.typeId);
  const terms = payTermsOf(context, warband.typeId);
  return (fighter) => context.ruleset.pay.wageForMission(fighter, lastAftermath, terms);
}

/** The special missions on offer to the campaign's warband: one that is a part of a drollery only while there is any of that, and none from a client who has yet to turn up in the camp. */
export function missionsOffered(context: CampaignContext, state: CampaignState): readonly MissionDefinition[] {
  const growth = growthRulesOf(context, state);
  return context.missions
    .missionsFor(state.warband)
    .filter(({ drollery }) => drollery === undefined || isDrolleryNow(drollery, state, context))
    .filter(({ client }) => client === undefined || growth.isAbout(client, state.home))
    .map((mission) => told(mission, state));
}

/** A mission to bring somebody home names them: whoever lies in hell now, or did until it was done. */
function told(mission: MissionDefinition, { warband, lastAftermath }: CampaignState): MissionDefinition {
  const patient = mission.rescue ? (swappedIn(warband) ?? lastAftermath?.patient) : undefined;
  return patient ? aboutPatient(mission, patient.name) : mission;
}

/** The raids it may go on now: one for each district of hell that it gets to. */
export function raidsOffered(context: CampaignContext, state: CampaignState): readonly MissionDefinition[] {
  return context.hell.knownTo(state.warband).levels.flatMap(({ districts }) => districts.map(({ raid }) => raid));
}

/** The mission chosen for the next fight; a game saved before missions goes on the first one offered. */
export function chosenMission(context: CampaignContext, state: CampaignState): MissionDefinition | null {
  const chosen = state.missionId ? context.missions.mission(state.missionId) : undefined;
  return chosen ? told(chosen, state) : (missionsOffered(context, state)[0] ?? null);
}

/** The fight the campaign opens with, while it still is to be won: until then the band has no home. */
export function openingFight(context: CampaignContext, state: CampaignState): MissionDefinition | null {
  const { opening } = context.missions;
  return state.phase === "muster" && opening?.id === state.missionId ? opening : null;
}

/** Whether nothing comes of a battle that ended so, as the mission fought is begun again until it is won. */
export function isBegunAgain(context: CampaignContext, state: CampaignState, { winnerWarbandId }: Pick<BattleReport, "winnerWarbandId">): boolean {
  return chosenMission(context, state)?.untilWon === true && winnerWarbandId !== state.warband.id;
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

/** The fight a mission leads this band to, as the battle receives it: its guards, rated by the same rule as the warband, on its own kinds of battlefield, and what its camp waits for from there. One that nobody is told of has no permit, and nobody waiting. */
export function encounterOf(context: CampaignContext, mission: MissionDefinition, band?: BandAtHome): BattleEncounter {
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
  const wanted = band ? thingsFor(mission.id, context, band) : [];
  return { name: mission.name, ...(mission.premise ? { premise: mission.premise } : {}), ...(mission.untilWon ? { untilWon: true } : {}), opposition: { name: mission.guards.name, rating: context.ruleset.rating.rate(guards), fighters }, terrains: mission.terrains ?? [], ...(mission.size ? { size: mission.size } : {}), ...(mission.hoard ? { hoard: mission.hoard } : {}), ...(mission.emptyHouses ? { emptyHouses: true } : {}), ...(mission.guards.before ? { kept: mission.guards.before } : {}), ...(wanted.length > 0 ? { wanted } : {}), ...objectiveIn(mission), ...lettingPass(mission, band?.warband, context) };
}

/** Which of a mission's guards let a band pass, as it has the permit that they ask for. */
function lettingPass({ guards }: MissionDefinition, band: Warband | undefined, { theme }: CampaignContext): Pick<BattleEncounter, "letBy"> {
  if (!band) return {};
  const letBy = guards.groups.flatMap(({ asksFor, count }, group) => (asksFor !== undefined && hasPermit(asksFor, theme.loot, band) ? Array.from({ length: count }, (_, index) => guardId(group, index)) : []));
  return letBy.length > 0 ? { letBy } : {};
}

/** What a mission is about, with whom to kill picked out among its guards, or who of them is behind what is to be broken down. */
function objectiveIn({ objective, guards }: MissionDefinition): Pick<BattleEncounter, "objective"> {
  if (objective?.type === "break") {
    const behind = guards.groups.flatMap(({ count, behindUntil }, group) => (behindUntil === undefined ? [] : Array.from({ length: count }, (_, index) => ({ who: guardId(group, index), after: behindUntil * objective.holds }))));
    return { objective: { ...objective, ...(behind.length > 0 ? { behind } : {}) } };
  }
  if (objective?.type !== "kill") return objective ? { objective } : {};
  const group = guards.groups.findIndex(({ foe }) => foe === objective.foe);
  return group < 0 ? {} : { objective: { type: "kill", fighterId: guardId(group, 0), name: objective.name, ...(objective.thenOthers ? { thenOthers: objective.thenOthers } : {}) } };
}

const guardId = (group: number, index: number): string => `guard-${group + 1}-${index + 1}`;
