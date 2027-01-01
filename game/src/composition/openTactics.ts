import { setUpTactics } from "../application/battle/tactics/setUpTactics";
import { tacticalReport } from "../application/battle/tactics/tacticalReport";
import { TacticalSession } from "../application/battle/tactics/tacticalSession";
import type { SideId } from "../domain/battle/battleState";
import type { Pace } from "../domain/battle/pace";
import type { Enemy, EnemySituation } from "../domain/battle/ports/enemy";
import type { GridSpace } from "../domain/battle/ports/gridSpace";
import type { TacticalController } from "../domain/battle/ports/tacticalController";
import type { TacticalFact, TacticalSessionEvent } from "../domain/battle/tacticalEvents";
import type { TacticalState } from "../domain/battle/tacticalState";
import type { BattleEncounter, BattleObjective } from "../domain/contracts/battleEncounter";
import type { BattleReadyRoster } from "../domain/contracts/battleReadyRoster";
import type { BattleReport } from "../domain/contracts/battleReport";
import type { Household, PropDefinition, TerrainType } from "../domain/model/battlefield";
import type { Theme } from "../domain/model/theme";
import type { EventBus } from "../domain/ports/eventBus";
import type { RepeatableRandom } from "../domain/ports/randomSource";
import { pickFrom } from "../domain/ports/randomSource";
import { SimpleEventBus } from "../infrastructure/events/simpleEventBus";
import { armed } from "../rules/battle/enemies/arming";
import { missionGuards } from "../rules/battle/enemies/missionGuards";
import { RIVAL_WARBAND_ID, rivalBand } from "../rules/battle/enemies/rivalBand";
import { BandOnFoot } from "../rules/battle/freeWalk/bandOnFoot";
import { WalkingRounds } from "../rules/battle/freeWalk/walkingRounds";
import { breakingIn } from "../rules/battle/goals/breakingIn";
import { bringingOutLoot } from "../rules/battle/goals/bringingOutLoot";
import { carryingOutThePrize } from "../rules/battle/goals/carryingOutThePrize";
import { holdingTheField } from "../rules/battle/goals/holdingTheField";
import { killingTheQuarry } from "../rules/battle/goals/killingTheQuarry";
import { ActionPoints } from "../rules/battle/tactics/actionPoints";
import { allPlunder } from "../rules/battle/tactics/allPlunder";
import { AlternatingTurns } from "../rules/battle/tactics/alternatingTurns";
import { GUARDED_GROUND } from "../rules/battle/tactics/guardedGround";
import { GuardedHoard } from "../rules/battle/tactics/guardedHoard";
import { keepingWatchBefore } from "../rules/battle/tactics/keepingWatchBefore";
import { keptPosts } from "../rules/battle/tactics/keptPosts";
import { USUAL_PACE } from "../rules/battle/tactics/paces";
import { PlunderedHouses } from "../rules/battle/tactics/plunderedHouses";
import { stepByStep } from "../rules/battle/tactics/stepByStepPlayback";
import { StandardTacticalRules } from "../rules/battle/tactics/standardTacticalRules";
import { farOff, flanking } from "../rules/battle/tactics/strikeEdges";
import { soreKnuckles } from "../rules/battle/traits/numb";
import { TRAIT_KINDS } from "../rules/battle/traits/traitKinds";
import { TacticalAi } from "../rules/battle/tactics/tacticalAi";
import { atWhatTheyTakeUp, besideAnEnemy } from "../rules/battle/tactics/walkStops";
import type { BattleFields } from "./battlefieldProviders";
import { battlefieldOf, inSize } from "./battlefieldProviders";

/** The player's side, which comes in over the south edge, and the computer's. */
const PLAYER_SIDE = "south";
const RIVAL_SIDE = "north";
/** Who may stand against the player's, asked in turn. */
const ENEMIES = [missionGuards, rivalBand];
/** What a side may win by, the first thing first. */
const GOALS = [killingTheQuarry, carryingOutThePrize, bringingOutLoot, breakingIn, holdingTheField];
const ID_RADIX = 36;
const ID_RANGE = 1_000_000_000;

/** All of a theme that a turn-based battle knows of, its warbands only to find a rival among where no mission says who that is. */
export type FoughtOver = Pick<Theme, "id" | "warbandTypes" | "equipment" | "abilities" | "loot" | "battlefield">;

/** What a turn-based battle is fought with, whoever watches it. */
export interface TacticsTerms {
  readonly theme: FoughtOver;
  readonly roster: BattleReadyRoster;
  /** The mission fought: against its guards, on its kinds of battlefield, for what it pays. Without one, a rival band as big as the roster is met anywhere. */
  readonly encounter?: BattleEncounter;
  /** What they are after there: what the mission fought is about, unless told otherwise. */
  readonly objective?: BattleObjective | undefined;
  readonly random: RepeatableRandom;
  /** How fast fighters go their ways now, asked all the time; at the usual pace unless told otherwise. */
  readonly pace?: () => Pace;
  /** What it is fought on; a new board of the theme's unless told otherwise. */
  readonly fields?: BattleFields;
}

/** A turn-based battle about to begin: its session, who plays the side that isn't the player's, and the report it will come to. */
export interface OpenedTactics {
  readonly session: TacticalSession;
  readonly bus: EventBus<TacticalSessionEvent>;
  readonly sideId: SideId;
  readonly rivalId: SideId;
  readonly rivalPlayer: TacticalController;
  readonly space: GridSpace;
  readonly terrain: TerrainType;
  readonly props: readonly PropDefinition[];
  readonly report: (ended: TacticalState, course: readonly TacticalFact[]) => BattleReport;
}

/** The one place that picks a turn-based battle's grid, the rules and their edges, where everybody stands as it opens, how moves play out, who the rival is and who plays it. */
export function openTactics({ theme, roster, encounter, objective = encounter?.objective, random, pace = () => USUAL_PACE, fields = battlefieldOf(theme) }: TacticsTerms): OpenedTactics {
  const { battlefield, generator, gridOf } = fields;
  const size = battlefield.sizes?.find(({ id }) => id === encounter?.size);
  const terrain = inSize(pickFrom(random, terrainsFor(encounter, battlefield.terrains)), size);
  const board = generator.generate(terrain, battlefield.props, random);
  const space = gridOf(board);
  const tactics = new StandardTacticalRules();
  const posts = terrain.fixed ? keptPosts(terrain.fixed.watches, GUARDED_GROUND) : GUARDED_GROUND;
  const enemy = enemyIn({ roster, encounter, theme, random });
  const state = setUpTactics({
    board,
    space,
    plan: encounter?.kept ? keepingWatchBefore(encounter.kept, posts) : posts,
    tactics,
    random,
    intruders: { side: { id: PLAYER_SIDE, name: roster.warbandName, warbandTypeId: roster.warbandTypeId }, fighters: armed(roster.fighters, theme, roster.abilities) },
    guards: { side: { id: RIVAL_SIDE, name: enemy.name, warbandTypeId: enemy.kindsId }, fighters: enemy.fighters },
    plunder: allPlunder(
      ...(encounter?.wanted ?? []).map((loot) => new GuardedHoard(oneOf(loot), theme.loot)),
      ...(encounter?.emptyHouses ? [] : [new PlunderedHouses(battlefield.props, theme.loot)]),
      ...(encounter?.hoard ? [new GuardedHoard(encounter.hoard, theme.loot)] : []),
    ),
    ...(encounter?.letBy ? { letBy: encounter.letBy } : {}),
    ...(objective ? { objective } : {}),
  });
  const bus = new SimpleEventBus<TacticalSessionEvent>();
  const walk = new BandOnFoot(board, space, pace, tactics);
  const context = { space, tactics, edges: [flanking, farOff, soreKnuckles], traits: TRAIT_KINDS, stops: [besideAnEnemy, atWhatTheyTakeUp], turns: new AlternatingTurns(), allowance: new ActionPoints(), goals: GOALS, playback: stepByStep(pace), walk, duty: new WalkingRounds(walk, pace), random };
  const reportId = `board-${Math.floor(random.next() * ID_RANGE).toString(ID_RADIX)}`;
  const currency = theme.loot.find((loot) => loot.kind === "currency");
  return {
    session: new TacticalSession(context, bus, state),
    bus,
    sideId: PLAYER_SIDE,
    rivalId: RIVAL_SIDE,
    rivalPlayer: new TacticalAi(),
    space,
    terrain,
    props: battlefield.props,
    report: (ended, course) =>
      tacticalReport(ended, {
        id: reportId,
        goals: GOALS,
        roster,
        sideId: PLAYER_SIDE,
        opponent: { warbandId: RIVAL_WARBAND_ID, name: enemy.name, rating: enemy.rating },
        opponentSideId: RIVAL_SIDE,
        currencyId: currency?.id ?? null,
        currencyPerTakedown: enemy.paidForEach,
      }, course),
  };
}

/** The mission's own battlefields; any, where it names none that the theme has, but those made for one fight alone unless there are no others. */
export function terrainsFor(encounter: BattleEncounter | undefined, terrains: readonly TerrainType[]): readonly TerrainType[] {
  const own = terrains.filter((terrain) => encounter?.terrains.includes(terrain.id));
  const forAnyFight = terrains.filter(({ fixed }) => !fixed);
  return [own, forAnyFight].find((fitting) => fitting.length > 0) ?? terrains;
}

/** Who stands against the roster: whoever the first of the kinds of enemy has there. */
function enemyIn(situation: EnemySituation): Enemy {
  for (const kind of ENEMIES) {
    const enemy = kind(situation);
    if (enemy) return enemy;
  }
  throw new Error("Nobody stands against the roster");
}

/** A thing that those who keep watch have by them every time. */
const oneOf = (loot: string): Household => ({ count: { min: 1, max: 1 }, goods: [{ loot, weight: 1 }] });
