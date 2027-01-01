import { isMissionDone } from "../../domain/model/aftermath";
import type { CampaignState } from "../../domain/model/campaign";
import type { Fighter } from "../../domain/model/fighter";
import { READY } from "../../domain/model/fighter";
import type { ImprovementDefinition } from "../../domain/model/home";
import { without } from "../../domain/model/home";
import { named } from "../../domain/model/patient";
import type { DeadFighter, RecruitType, Wage } from "../../domain/model/warband";
import { swappedIn } from "../../domain/model/warband";
import type { CampaignContext } from "../campaignContext";
import { homeRulesOf, wagesOf, warbandTypeOf } from "../campaignContext";
import type { FighterStatus } from "../debug/fighterStatuses";
import type { ImprovementTool } from "../debug/improvementTools";
import { drolleriesNow } from "../drolleries/drolleries";
import { findsThere } from "./findsThere";
import { newFighter } from "../fighterFactory";
import { raiseCheck } from "../campGrowth";
import { fighterCapacity, healCost, hireCost } from "../queries";
import type { StatModel } from "../view/fighterFactsModel";
import type { ActionModel, BadgeModel, CampScreenModel, ChoiceModel, HireModel, ImprovementCardModel, ImprovementStatus, LastBattle, RosterRowModel, TearDownModel } from "../view/viewModel";
import { campPlace, comerFor, improvementsHere, waitingFor } from "./campPlace";
import { clientModel, relicHome } from "./clientModel";
import { commandAction } from "./commandAction";
import { epitaphsOf } from "./epitaphs";
import { onTheBoard } from "./errands";
import { fighterFacts } from "./fighterFacts";
import { bedNote, linedUpFighter } from "./linedUpFighter";
import { lootOf } from "./lootLine";
import { noticesUp } from "./noticesUp";
import { relicsKept } from "./relicsKept";
import { stowedThings } from "./stowedThings";
import { tallyModel } from "./tally";
import { describeRefusal, levelAfter, missionName, money, plural, signedMoney } from "./words";

/** What the player may do in camp by hand, to test the game. */
export interface CampAids {
  /** The statuses they may give a fighter, if any. */
  readonly statuses?: readonly FighterStatus[];
  /** What they may do to an improvement, if anything. */
  readonly improvementTools?: readonly ImprovementTool[];
  /** Whether they may tell villagers what to do next. */
  readonly promptsVillagers?: boolean;
}

/** The camp as it stands, also while the band is somewhere else, such as before the missions' board: what can be done there is what could be done on being there. */
export function campModel(campaign: CampaignState, context: CampaignContext, { statuses = [], improvementTools = [], promptsVillagers = false }: CampAids = {}): CampScreenModel {
  const state: CampaignState = { ...campaign, phase: "camp" };
  const skin = context.theme.skin;
  const capacity = fighterCapacity(context, state);
  const missions = onTheBoard(state, context);
  return {
    kind: "camp",
    warbandType: state.warband.typeId,
    homeName: skin.homeName,
    tagline: skin.homeTagline,
    bandLabel: `${state.warband.fighters.length} of ${capacity} places`,
    ...bandRows(state, context, statuses),
    lastBattle: lastBattleOf(state, context),
    hires: hireableRecruits(state, context).map((recruit) => hireModel(recruit, state, context)),
    improvements: improvementsHere(state, context).map((improvement) => improvementCard(improvement, improvementTools, state, context)),
    place: campPlace(state, context),
    missions,
    toMissions: missions.length > 0 ? commandAction("Missions", { type: "goTo", phase: "board" }, state, context) : null,
    toMap: toMap(state, context),
    gateName: skin.gateName,
    promptsVillagers,
    tally: tallyModel(state, context),
    drolleries: drolleriesNow(state, context),
    notices: noticesUp(state, context),
    talkOfTheCamp: talkOfTheCamp(state, context),
    finds: findsThere(state, context),
    stowed: stowedThings(state, context),
  };
}

/** The way to the map of hell; null where the theme has none. */
function toMap(state: CampaignState, context: CampaignContext): ActionModel | null {
  return context.theme.hell ? commandAction(context.theme.skin.phaseNames.map, { type: "goTo", phase: "map" }, state, context) : null;
}

/** What villagers have to say while they wait for something to be built, or while one of the enemy lies in a fighter's bed. */
function talkOfTheCamp(state: CampaignState, context: CampaignContext): CampScreenModel["talkOfTheCamp"] {
  const { theme: { mixUp } } = context;
  const patient = swappedIn(state.warband);
  const asked = improvementsHere(state, context).flatMap(({ id }) => waitingFor(id, state, context) ?? []).map(({ villagerId, asks }) => [villagerId, asks] as const);
  const heard = patient && mixUp ? Object.entries(mixUp.sayings).flatMap(([villagerId, sayings]) => sayings.map((saying) => [villagerId, named(saying, patient.name)] as const)) : [];
  return Object.fromEntries([...Map.groupBy([...asked, ...heard], ([villagerId]) => villagerId)].map(([villagerId, lines]) => [villagerId, lines.map(([, words]) => words)]));
}

/** The last battle, and who comes home from it: all who went, and whoever they went to fetch. */
function lastBattleOf({ lastAftermath }: CampaignState, context: CampaignContext): LastBattle {
  if (!lastAftermath) return { id: null, team: [], relic: null, haul: null };
  const { reportId: id, fighters, patient } = lastAftermath;
  const fetched = patient && isMissionDone(lastAftermath) ? [patient.fighterId] : [];
  return {
    id,
    team: [...fighters.map(({ fighterId }) => fighterId), ...fetched],
    relic: relicHome(lastAftermath, context),
    haul: { loot: lootOf(lastAftermath, context), client: clientModel(lastAftermath, context), currency: context.theme.skin.currencyName },
  };
}

/** All that is told of everybody in the band, and of its dead. */
export function bandRows(state: CampaignState, context: CampaignContext, statuses: readonly FighterStatus[] = []): Pick<CampScreenModel, "roster" | "dead"> {
  const epitaphs = epitaphsOf(state, context);
  return {
    roster: state.warband.fighters.map((fighter) => rosterRow(fighter, statuses, state, context)),
    dead: (state.warband.dead ?? []).map((fighter) => ({ ...deadRow(fighter, statuses, state, context), epitaph: epitaphs.get(fighter.id) ?? null })),
  };
}

/** "Paid 1 gold in camp, 4 on a mission", or that the fighter takes no wage. What it is counted in is told once, so that one icon stands for both. */
export function wageWords(wage: Wage, context: CampaignContext): string {
  if (wage.camp === 0 && wage.mission === 0) return "Takes no wage";
  return `Paid ${money(wage.camp, context)} in camp, ${wage.mission} on a mission`;
}

/** Somebody as their card in camp tells of them. */
export function rosterRow(fighter: Fighter, statuses: readonly FighterStatus[], state: CampaignState, context: CampaignContext): RosterRowModel {
  const lined = linedUpFighter(fighter, state, context);
  return {
    ...lined,
    typeId: fighter.recruitId,
    wage: wageWords(wagesOf(context, state.warband.typeId)(fighter), context),
    owed: (fighter.owed ?? 0) > 0,
    detail: lined.figure.role,
    progress: progressOf(fighter),
    badge: badgeFor(fighter, state, context),
    action: healAction(fighter, state, context),
    statuses: statuses.map((status) => statusModel(status, fighter, state, context)),
    dead: false,
    epitaph: null,
    facts: fighterFacts(fighter, context),
  };
}

/** One of the dead as they were in good health, and how they died: neither paid nor healed any more. What had yet to mend is over with; what stayed with them for good is still theirs. */
function deadRow(fighter: DeadFighter, statuses: readonly FighterStatus[], state: CampaignState, context: CampaignContext): RosterRowModel {
  const row = rosterRow({ ...fighter, condition: READY }, [], state, context);
  return {
    ...row,
    dead: true,
    facts: null,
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

function statusModel(status: FighterStatus, fighter: Fighter, state: CampaignState, context: CampaignContext): ChoiceModel {
  const refusal = status.refusal(fighter, state, context);
  const isOn = status.isOn(fighter, state);
  return {
    id: status.id,
    label: status.name,
    isOn,
    slot: status.slot ?? null,
    outcome: isOn ? `${status.name}: taken away, as if it had never been.` : status.outcome(fighter, state, context),
    enabled: refusal === null,
    reason: refusal && describeRefusal(refusal, state, context),
  };
}

function badgeFor(fighter: Fighter, state: CampaignState, context: CampaignContext): BadgeModel | null {
  const inBed = bedNote(fighter, state, context);
  if (inBed) return { text: inBed, tone: "ember" };
  if (fighter.owed) return { text: `Owed ${money(fighter.owed, context)}`, tone: "ember" };
  if (state.ledger.entries.some((entry) => entry.kind === "hire" && entry.subjectId === fighter.id)) {
    return { text: "Hired", tone: "green" };
  }
  return null;
}

/** How far a fighter has come, in the numbers their card shows. */
function progressOf({ advances, experience }: Fighter): readonly StatModel[] {
  return [{ id: "level", label: "Level", text: String(levelAfter(advances)), boosted: false }, { id: "experience", label: "XP", text: String(experience), boosted: false }];
}

function healAction(fighter: Fighter, state: CampaignState, context: CampaignContext): ActionModel | null {
  const cost = healCost(context, state, fighter);
  if (cost === null) return null;
  return commandAction(`Heal · ${money(cost, context)}`, { type: "heal", fighterId: fighter.id }, state, context);
}

function hireableRecruits(state: CampaignState, context: CampaignContext): readonly RecruitType[] {
  return warbandTypeOf(context, state.warband.typeId).recruits.filter((recruit) => recruit.hireable);
}

function hireModel(recruit: RecruitType, state: CampaignState, context: CampaignContext): HireModel {
  const price = money(hireCost(context, state, recruit), context);
  const newcomer = newFighter(state.warband, recruit, recruit.name, context.ruleset.advancement);
  const action = commandAction(`Hire · ${price}`, { type: "hire", recruitId: recruit.id }, state, context);
  return {
    id: recruit.id,
    price,
    fighter: { ...rosterRow(newcomer, [], state, context), detail: "", badge: null, action },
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
  const check = raiseCheck(context, state, improvement.id);
  const missionsLeft = rules.missionsToBuild(state.home, improvement.id);
  const status = missionsLeft > 0 ? "building" : statusOf(level, maxLevel, rules.isDormant(state.home, improvement.id), check.refusals.length > 0);
  const current = improvement.levels[level - 1];
  const shown = current ?? improvement.levels[0];
  const firstRefusal = check.refusals[0];
  const waiting = waitingFor(improvement.id, state, context);
  return {
    improvementId: improvement.id,
    name: improvement.name,
    kindName: improvement.kindName,
    status,
    level,
    maxLevel,
    raised: raisedSoFar(missionsLeft, current?.buildMissions ?? 0),
    levelLabel: status === "building" ? `Level ${level} of ${maxLevel} · ready after ${plural(missionsLeft, "mission", "missions")}` : levelLabel(status, level, maxLevel),
    relics: improvement.keepsRelics && level > 0 ? relicsKept(state.warband, context) : [],
    summary: shown?.summary ?? "",
    waiting,
    toThing: waiting?.thing && !waiting.thing.isHere ? toMap(state, context) : null,
    comer: comerFor(improvement.id, state, context),
    next: nextLine(status, level, check.nextLevel?.summary ?? null, firstRefusal ? describeRefusal(firstRefusal, state, context) : null),
    upkeepLabel: `Upkeep ${money(current ? rules.improvementUpkeep(state.home, improvement.id) : (shown?.upkeep ?? 0), context)} a mission`,
    action: check.nextLevel && commandAction(`${level === 0 ? "Build" : "Upgrade"} · ${money(check.nextLevel.cost, context)}`, { type: "raise", improvementId: improvement.id }, state, context),
    tearDown: level > 0 ? tearDownModel(improvement, state, context) : null,
    tools: tools.flatMap((tool) => tool(improvement, state, context) ?? []),
  };
}

function tearDownModel({ id: improvementId }: ImprovementDefinition, state: CampaignState, context: CampaignContext): TearDownModel {
  const salvage = homeRulesOf(context, state).salvage(state.home, improvementId);
  return {
    action: commandAction(salvage > 0 ? `Tear down · ${signedMoney(salvage, context)}` : "Tear down", { type: "tearDown", improvementId }, state, context),
    warning: lostWith(improvementId, state, context).join(" ") || null,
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
