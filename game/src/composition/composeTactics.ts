import type { PickedInjury } from "../application/debug/endByHand";
import { EndByHand } from "../application/debug/endByHand";
import type { FighterToField } from "../application/battle/tactics/setUpTactics";
import { setUpTactics } from "../application/battle/tactics/setUpTactics";
import { TacticalBattle } from "../application/battle/tactics/tacticalBattle";
import { tacticalReport } from "../application/battle/tactics/tacticalReport";
import { TacticalSession } from "../application/battle/tactics/tacticalSession";
import type { TacticalView } from "../application/battle/tactics/tacticalView";
import type { HeardBattle } from "../application/sound/battleSounds";
import type { Pace } from "../domain/battle/pace";
import type { GridSpace } from "../domain/battle/ports/gridSpace";
import type { Weapon } from "../domain/battle/weapon";
import type { TacticalSessionEvent } from "../domain/battle/tacticalEvents";
import type { BattleEncounter } from "../domain/contracts/battleEncounter";
import type { BattleReadyRoster, RosterFighter } from "../domain/contracts/battleReadyRoster";
import type { BattleReport } from "../domain/contracts/battleReport";
import type { PropDefinition, TerrainType } from "../domain/model/battlefield";
import type { EquipmentDefinition } from "../domain/model/equipment";
import { SHOOTS_NOTHING } from "../domain/model/missile";
import type { PartDefinition } from "../domain/model/look";
import type { Theme } from "../domain/model/theme";
import type { RecruitType, WarbandType } from "../domain/model/warband";
import type { RandomSource, RepeatableRandom } from "../domain/ports/randomSource";
import { pickFrom } from "../domain/ports/randomSource";
import { SimpleEventBus } from "../infrastructure/events/simpleEventBus";
import { BandOnFoot } from "../rules/battle/freeWalk/bandOnFoot";
import { WalkingRounds } from "../rules/battle/freeWalk/walkingRounds";
import { GUARDED_GROUND } from "../rules/battle/tactics/guardedGround";
import { USUAL_PACE } from "../rules/battle/tactics/paces";
import { stepByStep } from "../rules/battle/tactics/stepByStepPlayback";
import { StandardTacticalRules } from "../rules/battle/tactics/standardTacticalRules";
import { charging, flanking } from "../rules/battle/tactics/strikeEdges";
import { TacticalAi } from "../rules/battle/tactics/tacticalAi";
import { LOOTING_HELL } from "../themes/lootingHell/lootingHellTheme";
import { battlefieldOf, gridOf, inSize } from "./battlefieldProviders";

/** The player's side, which comes in over the south edge, and the computer's. */
const PLAYER_SIDE = "south";
const RIVAL_SIDE = "north";
const RIVAL_WARBAND_ID = "rival";
/** What a side of the theme's foes goes by where a warband has its type. */
const FOES = "foes";
/** Loot paid out for each enemy a fighter fells where no mission pays for the battle. */
const CURRENCY_PER_TAKEDOWN = 10;
const ID_RADIX = 36;
const ID_RANGE = 1_000_000_000;

/** What only the host can give a turn-based battle: the roster sent in, where the panels go, the dice, and what to do with the report. */
export interface TacticsHost {
  readonly roster: BattleReadyRoster;
  /** The mission fought: against its guards, on its kinds of battlefield, for what it pays. Without one, a rival band as big as the roster is met anywhere. */
  readonly encounter?: BattleEncounter;
  readonly view: TacticalView;
  readonly random: RepeatableRandom;
  /** How fast fighters go their ways now, asked all the time; at the usual pace unless told otherwise. */
  readonly pace?: () => Pace;
  /** Called once the player leaves the field, with the battle's report. */
  readonly finish: (report: BattleReport) => void;
  /** What the button that leaves the field says; counting the losses, which comes next in a campaign, unless told otherwise. */
  readonly leaveLabel?: string;
  /** What to pick from for whoever falls, for a player who may end the battle as they like. Without it, only fighting or leaving ends it. */
  readonly injuries?: readonly PickedInjury[] | null;
  /** Whether the player may go back to earlier moments of the battle; not unless told so. */
  readonly goesBack?: boolean;
  /** Defaults to the looting Hell theme. */
  readonly theme?: Theme;
}

/** A battle ready to be shown: the battle, its grid, and the scenery and parts its 3D view draws. */
export interface ComposedTactics {
  readonly battle: TacticalBattle;
  readonly space: GridSpace;
  readonly props: readonly PropDefinition[];
  readonly parts: readonly PartDefinition[];
  /** What is heard of it. */
  readonly heard: HeardBattle;
}

/**
 * The turn-based battle's composition root: the one place that picks the grid, the rules and their edges,
 * where everybody stands as it opens, how moves play out, who the rival is and who plays it.
 */
export function composeTactics(host: TacticsHost): ComposedTactics {
  const theme = host.theme ?? LOOTING_HELL;
  const { battlefield, generator } = battlefieldOf(theme);
  const size = battlefield.sizes?.find(({ id }) => id === host.encounter?.size);
  const terrain = inSize(pickFrom(host.random, terrainsFor(host.encounter, battlefield.terrains)), size);
  const board = generator.generate(terrain, battlefield.props, host.random);
  const space = gridOf(board);
  const tactics = new StandardTacticalRules();
  const enemy = host.encounter ? guardsOf(host.encounter, theme.equipment) : rivalOf(host.roster, theme, host.random);
  const state = setUpTactics({
    board,
    space,
    plan: GUARDED_GROUND,
    tactics,
    random: host.random,
    intruders: { side: { id: PLAYER_SIDE, name: host.roster.warbandName, warbandTypeId: host.roster.warbandTypeId }, fighters: armed(host.roster.fighters, theme.equipment) },
    guards: { side: { id: RIVAL_SIDE, name: enemy.name, warbandTypeId: enemy.kindsId }, fighters: enemy.fighters },
    ...(host.encounter?.prize ? { prize: host.encounter.prize } : {}),
  });
  const bus = new SimpleEventBus<TacticalSessionEvent>();
  const pace = host.pace ?? (() => USUAL_PACE);
  const playback = stepByStep(pace);
  const walk = new BandOnFoot(board, space, pace);
  const context = { space, tactics, edges: [flanking, charging], playback, walk, duty: new WalkingRounds(walk, pace), random: host.random };
  const reportId = `board-${Math.floor(host.random.next() * ID_RANGE).toString(ID_RADIX)}`;
  const currency = theme.loot.find((loot) => loot.kind === "currency");
  const battle = new TacticalBattle({
    session: new TacticalSession(context, bus, state),
    bus,
    sideId: PLAYER_SIDE,
    computer: new TacticalAi(),
    kinds: [...theme.warbandTypes, { id: FOES, recruits: theme.foes }],
    view: host.view,
    ...(host.injuries ? { endByHand: new EndByHand(host.injuries) } : {}),
    ...(host.encounter ? { title: host.encounter.name } : {}),
    ...(host.leaveLabel ? { leaveLabel: host.leaveLabel } : {}),
    goesBack: host.goesBack ?? false,
    finish: (ended, course) =>
      host.finish(tacticalReport(ended, {
        id: reportId,
        roster: host.roster,
        sideId: PLAYER_SIDE,
        opponent: { warbandId: RIVAL_WARBAND_ID, name: enemy.name, rating: enemy.rating },
        opponentSideId: RIVAL_SIDE,
        currencyId: currency?.id ?? null,
        // A mission pays its own prize for success, in the aftermath.
        currencyPerTakedown: host.encounter ? 0 : CURRENCY_PER_TAKEDOWN,
      }, course)),
  });
  const heard = { battle, terrain, props: battlefield.props, equipment: theme.equipment };
  return { battle, space, props: battlefield.props, parts: theme.parts ?? [], heard };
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
