import type { Board } from "../../../domain/battle/board";
import type { BattleFighter, BattleSide } from "../../../domain/battle/battleState";
import { HOLD } from "../../../domain/battle/battleState";
import type { BattleRules } from "../../../domain/battle/ports/battleRules";
import type { DeploymentPlan } from "../../../domain/battle/ports/deploymentPlan";
import type { GridSpace } from "../../../domain/battle/ports/gridSpace";
import type { Point } from "../../../domain/battle/point";
import type { DeploymentZone, TacticalState } from "../../../domain/battle/tacticalState";
import type { Weapon } from "../../../domain/battle/weapon";
import type { Stats } from "../../../domain/model/stats";
import type { RandomSource } from "../../../domain/ports/randomSource";
import { rollBetween } from "../../../domain/ports/randomSource";

/** A fighter going into battle: who it is, what kind of fighter, its numbers and its weapons. */
export interface FighterToField {
  readonly id: string;
  readonly name: string;
  readonly recruitId: string;
  readonly stats: Stats;
  readonly weapons: readonly Weapon[];
}

/** One side of a turn-based battle: its fighters, and whether its player sets them down by hand or they are put down at random. */
export interface SideToField {
  readonly side: BattleSide;
  readonly fighters: readonly FighterToField[];
  readonly placement: "byHand" | "atRandom";
}

export interface TacticalSetup {
  readonly board: Board;
  readonly space: GridSpace;
  readonly plan: DeploymentPlan;
  readonly rules: BattleRules;
  readonly random: RandomSource;
  /** In the order they take turns. */
  readonly sides: readonly SideToField[];
}

/** A turn-based battle ready to be set up: sides set down by hand wait in the reserve, the rest stand at random cells of their zone. */
export function setUpTactics(setup: TacticalSetup): TacticalState {
  const zones: DeploymentZone[] = setup.sides.map((entry, index) => ({ sideId: entry.side.id, cells: setup.plan.zone(setup.board, setup.space, index, entry.fighters.length) }));
  const reserve: BattleFighter[] = [];
  const fielded: BattleFighter[] = [];
  setup.sides.forEach((entry, index) => {
    const cells = zones[index]?.cells ?? [];
    const fighters = entry.fighters.map((fighter) => toBattle(fighter, entry.side, setup.rules, cells[0] ?? { x: 0, z: 0 }));
    if (entry.placement === "byHand") reserve.push(...fighters);
    else fielded.push(...placedAtRandom(fighters, cells, setup.board, setup.random));
  });
  const first = setup.sides[0]?.side.id ?? "";
  return {
    battle: { board: setup.board, sides: setup.sides.map((entry) => entry.side), fighters: fielded, clock: 0, nextSerial: fielded.length + reserve.length + 1, winner: null },
    phase: "deployment",
    reserve,
    zones,
    round: 0,
    sideToAct: first,
    activation: null,
    spent: [],
    takedowns: {},
    retreated: null,
    arms: Object.fromEntries(setup.sides.flatMap((entry) => entry.fighters.map((fighter) => [fighter.id, fighter.weapons]))),
  };
}

function toBattle(fighter: FighterToField, side: BattleSide, rules: BattleRules, at: Point): BattleFighter {
  const wounds = rules.wounds(fighter.stats);
  return { id: fighter.id, sideId: side.id, name: fighter.name, recruitId: fighter.recruitId, stats: fighter.stats, at, facing: { x: 0, z: 1 }, wounds, woundsLeft: wounds, order: HOLD, route: [], activity: "idle", blow: null, recovery: 0 };
}

/** Each fighter on a cell of the zone picked by the dice, no two on one, facing the middle of the board; those that find no cell stay out. */
function placedAtRandom(fighters: readonly BattleFighter[], cells: readonly Point[], board: Board, random: RandomSource): BattleFighter[] {
  const free = [...cells];
  const centre = { x: board.width / 2, z: board.depth / 2 };
  return fighters.flatMap((fighter) => {
    if (free.length === 0) return [];
    const [cell] = free.splice(rollBetween(random, 0, free.length - 1), 1) as [Point];
    return [{ ...fighter, at: cell, facing: { x: centre.x - cell.x, z: centre.z - cell.z } }];
  });
}
