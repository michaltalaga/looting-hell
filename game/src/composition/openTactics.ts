import type { FighterToField } from "../application/battle/tactics/setUpTactics";
import { setUpTactics } from "../application/battle/tactics/setUpTactics";
import { tacticalReport } from "../application/battle/tactics/tacticalReport";
import { TacticalSession } from "../application/battle/tactics/tacticalSession";
import type { SideId } from "../domain/battle/battleState";
import type { Pace } from "../domain/battle/pace";
import type { GridSpace } from "../domain/battle/ports/gridSpace";
import type { TacticalController } from "../domain/battle/ports/tacticalController";
import type { TacticalFact, TacticalSessionEvent } from "../domain/battle/tacticalEvents";
import type { TacticalState } from "../domain/battle/tacticalState";
import type { Weapon } from "../domain/battle/weapon";
import type { BattleEncounter } from "../domain/contracts/battleEncounter";
import type { BattleReadyRoster, RosterFighter } from "../domain/contracts/battleReadyRoster";
import type { BattleReport } from "../domain/contracts/battleReport";
import type { PropDefinition, TerrainType } from "../domain/model/battlefield";
import type { EquipmentDefinition } from "../domain/model/equipment";
import { SHOOTS_NOTHING } from "../domain/model/missile";
import type { Theme } from "../domain/model/theme";
import type { RecruitType, WarbandType } from "../domain/model/warband";
import type { EventBus } from "../domain/ports/eventBus";
import type { RandomSource, RepeatableRandom } from "../domain/ports/randomSource";
import { pickFrom } from "../domain/ports/randomSource";
import { SimpleEventBus } from "../infrastructure/events/simpleEventBus";
import { BandOnFoot } from "../rules/battle/freeWalk/bandOnFoot";
import { WalkingRounds } from "../rules/battle/freeWalk/walkingRounds";
import { bringingOutLoot } from "../rules/battle/goals/bringingOutLoot";
import { carryingOutThePrize } from "../rules/battle/goals/carryingOutThePrize";
import { holdingTheField } from "../rules/battle/goals/holdingTheField";
import { killingTheQuarry } from "../rules/battle/goals/killingTheQuarry";
import { allPlunder } from "../rules/battle/tactics/allPlunder";
import { AlternatingTurns } from "../rules/battle/tactics/alternatingTurns";
import { GUARDED_GROUND } from "../rules/battle/tactics/guardedGround";
import { GuardedHoard } from "../rules/battle/tactics/guardedHoard";
import { USUAL_PACE } from "../rules/battle/tactics/paces";
import { PlunderedHouses } from "../rules/battle/tactics/plunderedHouses";
import { stepByStep } from "../rules/battle/tactics/stepByStepPlayback";
import { StandardTacticalRules } from "../rules/battle/tactics/standardTacticalRules";
import { charging, flanking } from "../rules/battle/tactics/strikeEdges";
import { TacticalAi } from "../rules/battle/tactics/tacticalAi";
import { atWhatTheyTakeUp, besideAnEnemy } from "../rules/battle/tactics/walkStops";
import { WalkThenStrike } from "../rules/battle/tactics/walkThenStrike";
import type { BattleFields } from "./battlefieldProviders";
import { battlefieldOf, inSize } from "./battlefieldProviders";

/** The player's side, which comes in over the south edge, and the computer's. */
const PLAYER_SIDE = "south";
const RIVAL_SIDE = "north";
const RIVAL_WARBAND_ID = "rival";
/** What a side of the theme's foes goes by where a warband has its type. */
export const FOES = "foes";
/** Loot paid out for each enemy a fighter fells where no mission pays for the battle. */
const CURRENCY_PER_TAKEDOWN = 10;
/** What a side may win by, the first thing first. */
const GOALS = [killingTheQuarry, carryingOutThePrize, bringingOutLoot, holdingTheField];
const ID_RADIX = 36;
const ID_RANGE = 1_000_000_000;

/** What a turn-based battle is fought with, whoever watches it. */
export interface TacticsTerms {
  readonly theme: Theme;
  readonly roster: BattleReadyRoster;
  /** The mission fought: against its guards, on its kinds of battlefield, for what it pays. Without one, a rival band as big as the roster is met anywhere. */
  readonly encounter?: BattleEncounter;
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
export function openTactics({ theme, roster, encounter, random, pace = () => USUAL_PACE, fields = battlefieldOf(theme) }: TacticsTerms): OpenedTactics {
  const { battlefield, generator, gridOf } = fields;
  const size = battlefield.sizes?.find(({ id }) => id === encounter?.size);
  const terrain = inSize(pickFrom(random, terrainsFor(encounter, battlefield.terrains)), size);
  const board = generator.generate(terrain, battlefield.props, random);
  const space = gridOf(board);
  const tactics = new StandardTacticalRules();
  const enemy = encounter ? guardsOf(encounter, theme.equipment) : rivalOf(roster, theme, random);
  const state = setUpTactics({
    board,
    space,
    plan: GUARDED_GROUND,
    tactics,
    random,
    intruders: { side: { id: PLAYER_SIDE, name: roster.warbandName, warbandTypeId: roster.warbandTypeId }, fighters: armed(roster.fighters, theme.equipment) },
    guards: { side: { id: RIVAL_SIDE, name: enemy.name, warbandTypeId: enemy.kindsId }, fighters: enemy.fighters },
    plunder: allPlunder(new PlunderedHouses(battlefield.props, theme.loot), ...(encounter?.hoard ? [new GuardedHoard(encounter.hoard, theme.loot)] : [])),
    ...(encounter?.objective ? { objective: encounter.objective } : {}),
  });
  const bus = new SimpleEventBus<TacticalSessionEvent>();
  const walk = new BandOnFoot(board, space, pace, tactics);
  const context = { space, tactics, edges: [flanking, charging], stops: [besideAnEnemy, atWhatTheyTakeUp], turns: new AlternatingTurns(), allowance: new WalkThenStrike(), goals: GOALS, playback: stepByStep(pace), walk, duty: new WalkingRounds(walk, pace), random };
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
        // A mission pays its own prize for success, in the aftermath.
        currencyPerTakedown: encounter ? 0 : CURRENCY_PER_TAKEDOWN,
      }, course),
  };
}

/** Who stands against the roster: their name, the kinds of fighter they are, by the id of the warband type or the foes, and how they weigh. */
interface Enemy {
  readonly name: string;
  readonly kindsId: string;
  readonly rating: number;
  readonly fighters: readonly FighterToField[];
}

/** The mission's own battlefields; any, where it names none that the theme has. */
function terrainsFor(encounter: BattleEncounter | undefined, terrains: readonly TerrainType[]): readonly TerrainType[] {
  const own = terrains.filter((terrain) => encounter?.terrains.includes(terrain.id));
  return own.length > 0 ? own : terrains;
}

function guardsOf({ opposition }: BattleEncounter, equipment: readonly EquipmentDefinition[]): Enemy {
  return { name: opposition.name, kindsId: FOES, rating: opposition.rating, fighters: armed(opposition.fighters, equipment) };
}

function rivalOf(roster: BattleReadyRoster, theme: Theme, random: RandomSource): Enemy {
  const type = theme.warbandTypes.find((candidate) => candidate.id !== roster.warbandTypeId) ?? pickFrom(random, theme.warbandTypes);
  return { name: type.name, kindsId: type.id, rating: roster.rating, fighters: rivalBand(type, roster.fighters.length, theme.equipment) };
}

/** A roster's fighters with the weapons among their gear. */
function armed(fighters: readonly RosterFighter[], equipment: readonly EquipmentDefinition[]): FighterToField[] {
  return fighters.map((fighter) => ({ ...fighter, weapons: weaponsOf(fighter.equipment, equipment) }));
}

/** A rival band as big as the roster: the warband type's kinds of fighter in turn, named from its pool, with their kind's gear. */
function rivalBand(type: WarbandType, count: number, equipment: readonly EquipmentDefinition[]): FighterToField[] {
  return Array.from({ length: count }, (_, index) => {
    const recruit = type.recruits[index % type.recruits.length] as RecruitType;
    const name = type.namePool[index % Math.max(1, type.namePool.length)] ?? recruit.name;
    return { id: `${RIVAL_WARBAND_ID}-${index + 1}`, name, recruitId: recruit.id, stats: recruit.stats, weapons: weaponsOf(recruit.equipment, equipment) };
  });
}

/** The weapons among the gear a fighter carries. */
function weaponsOf(itemIds: readonly string[], equipment: readonly EquipmentDefinition[]): Weapon[] {
  return itemIds.flatMap((itemId) => {
    const item = equipment.find((candidate) => candidate.id === itemId);
    return item?.weapon ? [{ id: item.id, name: item.name, stats: item.weapon, ...(item.shoots && item.shoots !== SHOOTS_NOTHING ? { shoots: item.shoots } : {}) }] : [];
  });
}
