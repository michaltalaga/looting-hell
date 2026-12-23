import type { FighterToField } from "../application/battle/tactics/setUpTactics";
import { setUpTactics } from "../application/battle/tactics/setUpTactics";
import { TacticalBattle } from "../application/battle/tactics/tacticalBattle";
import { tacticalReport } from "../application/battle/tactics/tacticalReport";
import { TacticalSession } from "../application/battle/tactics/tacticalSession";
import type { TacticalView } from "../application/battle/tactics/tacticalView";
import type { BattleSide } from "../domain/battle/battleState";
import type { GridSpace } from "../domain/battle/ports/gridSpace";
import type { Weapon } from "../domain/battle/weapon";
import type { TacticalSessionEvent } from "../domain/battle/tacticalEvents";
import type { BattleReadyRoster } from "../domain/contracts/battleReadyRoster";
import type { BattleReport } from "../domain/contracts/battleReport";
import type { PropDefinition } from "../domain/model/battlefield";
import type { EquipmentDefinition } from "../domain/model/equipment";
import type { PartDefinition } from "../domain/model/look";
import type { Theme } from "../domain/model/theme";
import type { RecruitType, WarbandType } from "../domain/model/warband";
import type { RandomSource } from "../domain/ports/randomSource";
import { pickFrom } from "../domain/ports/randomSource";
import { SimpleEventBus } from "../infrastructure/events/simpleEventBus";
import { HexSpace } from "../rules/battle/hexSpace";
import { StandardBattleRules } from "../rules/battle/standardBattleRules";
import { EDGE_AND_FAR_HALF } from "../rules/battle/tactics/edgeAndFarHalf";
import { STEP_BY_STEP } from "../rules/battle/tactics/stepByStepPlayback";
import { StandardTacticalRules } from "../rules/battle/tactics/standardTacticalRules";
import { charging, flanking } from "../rules/battle/tactics/strikeEdges";
import { TacticalAi } from "../rules/battle/tactics/tacticalAi";
import { LOOTING_HELL } from "../themes/lootingHell/lootingHellTheme";
import { battlefieldOf } from "./battlefieldProviders";

/** The player's side, which sets up along the south edge and acts first, and the computer's. */
const PLAYER_SIDE = "south";
const RIVAL_SIDE = "north";
const RIVAL_WARBAND_ID = "rival";
/** Loot paid out for each enemy a fighter fells: a placeholder until missions have a value of their own. */
const CURRENCY_PER_TAKEDOWN = 10;
const ID_RADIX = 36;
const ID_RANGE = 1_000_000_000;

/** What only the host can give a turn-based battle: the roster sent in, where the panels go, the dice, and what to do with the report. */
export interface TacticsHost {
  readonly roster: BattleReadyRoster;
  readonly view: TacticalView;
  readonly random: RandomSource;
  /** Called once the player leaves the field, with the battle's report. */
  readonly finish: (report: BattleReport) => void;
  /** What the button that leaves the field says; back to camp unless told otherwise. */
  readonly leaveLabel?: string;
  /** Defaults to the looting Hell theme. */
  readonly theme?: Theme;
}

/** A battle ready to be shown: the battle, its grid, and the scenery and parts its 3D view draws. */
export interface ComposedTactics {
  readonly battle: TacticalBattle;
  readonly space: GridSpace;
  readonly props: readonly PropDefinition[];
  readonly parts: readonly PartDefinition[];
}

/**
 * The turn-based battle's composition root: the one place that picks the grid, the rules and their edges,
 * how sides set up, how moves play out, who the rival is and who plays it.
 */
export function composeTactics(host: TacticsHost): ComposedTactics {
  const theme = host.theme ?? LOOTING_HELL;
  const { battlefield, generator } = battlefieldOf(theme);
  const board = generator.generate(pickFrom(host.random, battlefield.terrains), battlefield.props, host.random);
  const space = new HexSpace(board);
  const rules = new StandardBattleRules();
  const rivalType = theme.warbandTypes.find((type) => type.id !== host.roster.warbandTypeId) ?? pickFrom(host.random, theme.warbandTypes);
  const sides: BattleSide[] = [
    { id: PLAYER_SIDE, name: host.roster.warbandName, warbandTypeId: host.roster.warbandTypeId },
    { id: RIVAL_SIDE, name: rivalType.name, warbandTypeId: rivalType.id },
  ];
  const state = setUpTactics({
    board,
    space,
    plan: EDGE_AND_FAR_HALF,
    rules,
    random: host.random,
    sides: [
      { side: sides[0] as BattleSide, fighters: host.roster.fighters.map((fighter) => ({ ...fighter, weapons: weaponsOf(fighter.equipment, theme.equipment) })), placement: "byHand" },
      { side: sides[1] as BattleSide, fighters: rivalBand(rivalType, host.roster.fighters.length, theme.equipment), placement: "atRandom" },
    ],
  });
  const bus = new SimpleEventBus<TacticalSessionEvent>();
  const context = { space, rules, tactics: new StandardTacticalRules(), edges: [flanking, charging], playback: STEP_BY_STEP, random: host.random };
  const reportId = `board-${Math.floor(host.random.next() * ID_RANGE).toString(ID_RADIX)}`;
  const currency = theme.loot.find((loot) => loot.kind === "currency");
  const battle = new TacticalBattle({
    session: new TacticalSession(context, bus, state),
    bus,
    sideId: PLAYER_SIDE,
    computer: new TacticalAi(),
    warbandTypes: theme.warbandTypes,
    view: host.view,
    ...(host.leaveLabel ? { leaveLabel: host.leaveLabel } : {}),
    finish: (ended) =>
      host.finish(tacticalReport(ended, {
        id: reportId,
        roster: host.roster,
        sideId: PLAYER_SIDE,
        opponent: { warbandId: RIVAL_WARBAND_ID, name: rivalType.name, rating: host.roster.rating },
        opponentSideId: RIVAL_SIDE,
        currencyId: currency?.id ?? null,
        currencyPerTakedown: CURRENCY_PER_TAKEDOWN,
      })),
  });
  return { battle, space, props: battlefield.props, parts: theme.parts ?? [] };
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
    return item?.weapon ? [{ id: item.id, name: item.name, stats: item.weapon }] : [];
  });
}
