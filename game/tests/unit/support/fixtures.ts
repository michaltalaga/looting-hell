import { firstAftermath } from "../../../src/application/commands/recordBattle";
import type { CampaignContext } from "../../../src/application/campaignContext";
import { CampaignSession } from "../../../src/application/campaignSession";
import type { SessionEvent } from "../../../src/application/campaignSession";
import type { Command, Outcome } from "../../../src/application/commands/command";
import { STANDARD_COMMAND_HANDLERS, handle } from "../../../src/application/commands/handlers";
import { createCampaign } from "../../../src/application/newCampaign";
import { isDrolleryNow } from "../../../src/application/drolleries/drolleries";
import { hooksFor, missionsOffered, raidsOffered } from "../../../src/application/queries";
import { campaignContext } from "../../../src/composition/composeGame";
import type { BattleReport, FighterAction } from "../../../src/domain/contracts/battleReport";
import type { CampaignState } from "../../../src/domain/model/campaign";
import type { Drollery } from "../../../src/domain/model/drollery";
import type { Fighter } from "../../../src/domain/model/fighter";
import type { Prerequisite } from "../../../src/domain/model/home";
import type { LootTaken } from "../../../src/domain/model/loot";
import type { MissionDefinition } from "../../../src/domain/model/mission";
import type { Theme } from "../../../src/domain/model/theme";
import type { GamePage, PageNavigator, PageQuery } from "../../../src/domain/ports/pageNavigator";
import type { RandomSource, RepeatableRandom } from "../../../src/domain/ports/randomSource";
import type { BandStart } from "../../../src/domain/rules/bandStart";
import type { PostBattleContext } from "../../../src/domain/rules/postBattle";
import { SimpleEventBus } from "../../../src/infrastructure/events/simpleEventBus";
import { SeededRandom } from "../../../src/infrastructure/random/seededRandom";
import { GROWN_CAMP } from "../../../src/rules/starts/bandStarts";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { MAD_MEGS_MOB } from "../../../src/themes/lootingHell/madMegsMob";
import { BAND_OF_SIX, HOME_OF_SIX } from "../../bandOfSix";

export const DEFAULT_SEED = 1234;

/** What time it is in a test: always the same. */
export const NOW = Date.UTC(1500, 5, 24);

/** A navigator that only notes the pages it was asked to open, and what with. */
export class RecordingNavigator implements PageNavigator {
  readonly opened: { readonly page: GamePage; readonly query: PageQuery | undefined }[] = [];

  open(page: GamePage, query?: PageQuery): void {
    this.opened.push({ page, query });
  }
}

/** Returns the given numbers in order, then repeats the last one. */
export class ScriptedRandom implements RepeatableRandom {
  /** The number it gives next, counted from 0. */
  position = 0;

  private readonly values: readonly number[];

  constructor(values: readonly number[]) {
    this.values = values;
  }

  next(): number {
    const value = this.values[Math.min(this.position, this.values.length - 1)] ?? 0;
    this.position += 1;
    return value;
  }
}

/** A d100 roll as a random number that produces it. */
export function d100(roll: number): number {
  return (roll - 0.5) / 100;
}

export function context(theme: Theme = LOOTING_HELL, random: RandomSource = new SeededRandom(DEFAULT_SEED), whims: RandomSource | null = null): CampaignContext {
  return campaignContext(theme, random, whims);
}

/** The theme with these funny things in place of its own, and so without the missions and the stray's finds that are a part of its own. */
export function withDrolleries(drolleries: readonly Drollery[], theme: Theme = LOOTING_HELL): Theme {
  return { ...theme, drolleries, finds: [], missions: theme.missions.filter(({ drollery }) => drollery === undefined) };
}

/** The theme with one building of its home of use only once another has reached a level. */
export function needing(improvementId: string, prerequisite: Prerequisite, theme: Theme = LOOTING_HELL): Theme {
  const improvements = theme.home.improvements.map((improvement) => (improvement.id === improvementId ? { ...improvement, prerequisites: [prerequisite] } : improvement));
  return { ...theme, home: { ...theme.home, improvements } };
}

/** The game with a bonesetter's tent from the first day, so that there is a building to raise, and to tear down. */
export const WITH_A_TENT: Theme = { ...LOOTING_HELL, warbandTypes: LOOTING_HELL.warbandTypes.map((type) => ({ ...type, startingBuildings: [{ id: "bonesetters-tent", level: 1 }] })) };

/** Mad Meg's mob sets out as the tests' own band; a warband of any other theme as its type says. */
export const SIX_START: BandStart = { ...GROWN_CAMP, id: "six", roster: (type) => (type.id === MAD_MEGS_MOB.id ? BAND_OF_SIX : type.startingRoster) };

/** A new game of the first warband of the theme, Mad Meg's mob in the camp that the tests' own band has. */
export function newCampaign(ctx: CampaignContext = context()): CampaignState {
  const [type] = ctx.theme.warbandTypes;
  if (!type) throw new Error("Theme has no warband type");
  const campaign = createCampaign(ctx, type.id, SIX_START);
  return type.id === MAD_MEGS_MOB.id ? { ...campaign, home: HOME_OF_SIX } : campaign;
}

export function fighterNamed(state: CampaignState, name: string): Fighter {
  const fighter = state.warband.fighters.find((f) => f.name === name);
  if (!fighter) throw new Error(`No fighter named ${name}`);
  return fighter;
}

/** Runs a command and fails the test if it was refused. */
export function run(state: CampaignState, command: Command, ctx: CampaignContext): CampaignState {
  const outcome = handle(STANDARD_COMMAND_HANDLERS, state, command, ctx);
  if (!outcome.ok) throw new Error(`Command ${command.type} refused: ${JSON.stringify(outcome.refusal)}`);
  return outcome.state;
}

export function attempt(state: CampaignState, command: Command, ctx: CampaignContext): Outcome {
  return handle(STANDARD_COMMAND_HANDLERS, state, command, ctx);
}

export function refusalOf(outcome: Outcome) {
  if (outcome.ok) throw new Error("Expected a refusal");
  return outcome.refusal;
}

export function withFunds(state: CampaignState, funds: number): CampaignState {
  return { ...state, funds };
}

export function withLevels(state: CampaignState, levels: Record<string, number>): CampaignState {
  return { ...state, home: { levels } };
}

export function inPhase(state: CampaignState, phase: CampaignState["phase"]): CampaignState {
  return { ...state, phase };
}

export function updateFighter(state: CampaignState, fighterId: string, change: Partial<Fighter>): CampaignState {
  return {
    ...state,
    warband: {
      ...state.warband,
      fighters: state.warband.fighters.map((f) => (f.id === fighterId ? { ...f, ...change } : f)),
    },
  };
}

export interface ReportOptions {
  readonly id?: string;
  readonly fighters?: readonly string[];
  readonly takenOut?: readonly string[];
  readonly winner?: "us" | "them" | "draw";
  readonly loot?: readonly LootTaken[];
  readonly actions?: readonly Omit<FighterAction, "warbandId">[];
  readonly ownRating?: number;
  readonly rivalRating?: number;
  readonly abilitiesUsed?: readonly { abilityId: string; round: number }[];
}

export const RIVAL = "rival-warband";

/** A battle report for the campaign's warband against one rival. */
export function report(state: CampaignState, options: ReportOptions = {}): BattleReport {
  const warbandId = state.warband.id;
  const fighters = options.fighters ?? state.musterSelection;
  const winner = options.winner ?? "us";
  return {
    id: options.id ?? "report-1",
    participants: [
      { warbandId, warbandName: state.warband.name, rating: options.ownRating ?? 60, fighterIds: fighters },
      { warbandId: RIVAL, warbandName: "the Malebranche", rating: options.rivalRating ?? 60, fighterIds: [] },
    ],
    locationTag: null,
    winnerWarbandId: winner === "draw" ? null : winner === "us" ? warbandId : RIVAL,
    rounds: 5,
    fighters: fighters.map((fighterId) => ({
      warbandId,
      fighterId,
      takenOut: options.takenOut?.includes(fighterId) ? { by: "the Malebranche" } : null,
    })),
    actions: (options.actions ?? []).map((action) => ({ ...action, warbandId })),
    loot: [{ warbandId, items: options.loot ?? [] }],
    abilitiesUsed: (options.abilitiesUsed ?? []).map((use) => ({ ...use, warbandId })),
    battlefieldDamage: [],
  };
}

/** The first mission a campaign's warband may go on, or this one while it is offered: a special one that nothing bars it from, or a raid into hell once those are done. */
export function firstMission(ctx: CampaignContext, state: CampaignState, wanted?: string): MissionDefinition {
  const offered = [...missionsOffered(ctx, state), ...raidsOffered(ctx, state)].filter((mission) => ctx.missions.barTo(mission, state.warband, state.home) === null);
  const mission = offered.find(({ id }) => id === wanted) ?? offered[0];
  if (!mission) throw new Error("No mission on offer");
  return mission;
}

/** A campaign that has chosen the first mission and sends everyone fit, ready to record a battle. */
export function mustered(ctx: CampaignContext, state: CampaignState = newCampaign(ctx)): CampaignState {
  return sendEveryone(ctx, run(state, { type: "chooseMission", missionId: firstMission(ctx, state).id }, ctx));
}

/** Picks everyone fit to go who isn't picked yet. */
export function sendEveryone(ctx: CampaignContext, state: CampaignState): CampaignState {
  return state.warband.fighters
    .filter((fighter) => ctx.ruleset.muster.isEligible(fighter) && !state.musterSelection.includes(fighter.id))
    .reduce((current, fighter) => run(current, { type: "toggleMuster", fighterId: fighter.id }, ctx), state);
}

export function sessionFor(ctx: CampaignContext, state: CampaignState = newCampaign(ctx)) {
  const bus = new SimpleEventBus<SessionEvent>();
  const events: SessionEvent[] = [];
  bus.subscribe((event) => events.push(event));
  const session = new CampaignSession(ctx, bus, STANDARD_COMMAND_HANDLERS, { now: () => NOW }, state);
  return { session, bus, events };
}

/** The context a post-battle step receives, with an empty aftermath for each fighter who fought. */
export function stepContext(ctx: CampaignContext, state: CampaignState, battle: BattleReport, random: RandomSource = ctx.random, mission: MissionDefinition | null = null): PostBattleContext {
  return {
    report: battle,
    mission,
    theme: ctx.theme,
    hooks: hooksFor(ctx, state),
    random,
    hasDrollery: (drolleryId, campaign) => isDrolleryNow(drolleryId, campaign, ctx),
    campaign: state,
    events: [],
    aftermath: firstAftermath(battle, state.warband),
  };
}
