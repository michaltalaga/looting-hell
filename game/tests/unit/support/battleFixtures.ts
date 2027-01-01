import type { Board, Obstacle } from "../../../src/domain/battle/board";
import { footprintOver } from "../../../src/domain/battle/footprint";
import type { BattleFighter, BattleState } from "../../../src/domain/battle/battleState";
import type { Area, Point } from "../../../src/domain/battle/point";
import type { GridSpace } from "../../../src/domain/battle/ports/gridSpace";
import type { PropDefinition, TerrainType } from "../../../src/domain/model/battlefield";
import type { Stats } from "../../../src/domain/model/stats";
import type { Weapon } from "../../../src/domain/battle/weapon";
import type { Deed, TacticalState } from "../../../src/domain/battle/tacticalState";
import type { RandomSource } from "../../../src/domain/ports/randomSource";
import type { TacticalContext } from "../../../src/application/battle/tactics/tacticalCommands";
import { METRES_A_STEP } from "../../../src/domain/battle/point";
import { BandOnFoot } from "../../../src/rules/battle/freeWalk/bandOnFoot";
import { WalkingRounds } from "../../../src/rules/battle/freeWalk/walkingRounds";
import { breakingIn } from "../../../src/rules/battle/goals/breakingIn";
import { bringingOutLoot } from "../../../src/rules/battle/goals/bringingOutLoot";
import { carryingOutThePrize } from "../../../src/rules/battle/goals/carryingOutThePrize";
import { holdingTheField } from "../../../src/rules/battle/goals/holdingTheField";
import { killingTheQuarry } from "../../../src/rules/battle/goals/killingTheQuarry";
import { HexSpace } from "../../../src/rules/battle/hexSpace";
import { ActionPoints } from "../../../src/rules/battle/tactics/actionPoints";
import { AlternatingTurns } from "../../../src/rules/battle/tactics/alternatingTurns";
import { StandardTacticalRules } from "../../../src/rules/battle/tactics/standardTacticalRules";
import { farOff, flanking } from "../../../src/rules/battle/tactics/strikeEdges";
import { soreKnuckles } from "../../../src/rules/battle/traits/numb";
import { TRAIT_KINDS } from "../../../src/rules/battle/traits/traitKinds";
import { USUAL_PACE } from "../../../src/rules/battle/tactics/paces";
import { stepByStep } from "../../../src/rules/battle/tactics/stepByStepPlayback";
import { atWhatTheyTakeUp, besideAnEnemy } from "../../../src/rules/battle/tactics/walkStops";

/** A prop of the given footprint; other fields as a crate's. */
export function propOf(id: string, size: Partial<PropDefinition["size"]> = {}, more: Partial<PropDefinition> = {}): PropDefinition {
  return { id, name: id, kind: "other", size: { width: 1, depth: 1, height: 1, ...size }, cover: "light", blocksMovement: true, glow: null, shape: "crate", ...more };
}

export function terrainOf(more: Partial<TerrainType> = {}): TerrainType {
  return { id: "field", name: "Field", layout: "open", size: { width: 20, depth: 20 }, soil: "grass", ground: "#333333", mood: { sky: "#000000", fog: "#111111", darkness: 40 }, props: [], ...more };
}

/** Something tall standing on this ground, hiding what is behind it. */
export function obstacleOn(area: Area, more: Partial<Obstacle> = {}): Obstacle {
  return { footprint: footprintOver(area), footing: footprintOver(area), height: 6, cover: "heavy", ...more };
}

/** An empty board, the sides setting up in strips along its south and north edges. */
export function boardOf(more: Partial<Board> = {}): Board {
  const width = more.width ?? 20;
  const depth = more.depth ?? 20;
  const deployment: Area[] = [
    { x0: 5, z0: 0.5, x1: width - 5, z1: 4.5 },
    { x0: 5, z0: depth - 4.5, x1: width - 5, z1: depth - 0.5 },
  ];
  return { terrainId: "field", width, depth, soil: "grass", ground: "#333333", mood: { sky: "#000000", fog: "#111111", darkness: 40 }, surfaces: [], pieces: [], obstacles: [], floors: [], stairs: [], deployment, ...more };
}

/** A spot by a board's left edge where one can walk, but that lies in no cell: every other row of hexes begins half a hex further in. */
export function notchAtTheEdge(space: GridSpace): Point {
  const edge = Math.min(...space.cells.map(({ x }) => x));
  const notch = space.cells.map(({ z }) => ({ x: edge, z })).find((at) => space.cellAt(at) === null);
  if (!notch) throw new Error("This grid has no notches at its left edge.");
  return notch;
}

/** Four action points, each good for one step; hits those like them seven times in ten. */
export const AVERAGE: Stats = { points: 4, move: METRES_A_STEP, fight: 4, shoot: 5, strength: 4, toughness: 4, wounds: 1 };

export function fighterOf(id: string, sideId: string, more: Partial<BattleFighter> = {}): BattleFighter {
  return { id, sideId, name: id, recruitId: "rioter", stats: AVERAGE, at: { x: 10, z: 10 }, facing: { x: 0, z: 1 }, wounds: 1, woundsLeft: 1, route: [], activity: "idle", blow: null, ...more };
}

export function battleOf(fighters: readonly BattleFighter[], more: Partial<BattleState> = {}): BattleState {
  return {
    board: boardOf(),
    sides: [
      { id: "south", name: "South", warbandTypeId: "mob" },
      { id: "north", name: "North", warbandTypeId: "company" },
    ],
    fighters,
    clock: 0,
    winner: null,
    ...more,
  };
}

/** What a weapon of the tests is like: how many cells away it reaches, the action points of a blow, the least and the most damage of one, and from how many cells away it is heard. */
export interface WeaponNumbers {
  readonly reach?: number;
  readonly points?: number;
  readonly damage?: readonly [number, number];
  readonly noise?: number;
}

/** A weapon with these numbers; unless told otherwise it strikes by hand for half of an average turn, and is heard only right beside it. */
export function weaponOf(id: string, { reach = 1, points = 2, damage: [damage, mostDamage] = [2, 4], noise = 1 }: WeaponNumbers = {}): Weapon {
  return { id, name: id, stats: { points, damage, mostDamage, range: reach * METRES_A_STEP, noise: noise * METRES_A_STEP } };
}

/** A turn-based battle on hexes between these fighters, fighting in round one with the south to act, unless told otherwise. */
export function tacticalOf(fighters: readonly BattleFighter[], more: Partial<TacticalState> = {}): TacticalState {
  return { battle: battleOf(fighters), phase: "fighting", watches: [], unaware: [], hunts: {}, round: 1, opener: "south", sideToAct: "south", activation: null, spent: [], takedowns: {}, retreated: null, arms: {}, ...more };
}

/** What whoever acts has done in their turn: walked this many steps, or struck a blow for so many action points. */
export const walkedBy = (steps: number): Deed => ({ type: "walk", steps });
export const struckFor = (points: number): Deed => ({ type: "strike", points });

/** Moves played out at the usual pace. */
export const USUAL_PLAYBACK = stepByStep(() => USUAL_PACE);
/** A weapon that strikes by hand. */
export const BLADE = weaponOf("blade");
/** How long a strike by hand takes, whatever it is made with. */
export const USUAL_STRIKE = USUAL_PLAYBACK.strike(BLADE, 1);

/** Everybody hits as surely as anybody can, whoever they strike. */
export const SURE_HANDS: Pick<TacticalContext, "edges"> = { edges: [() => 10] };

/** What a side may win by in the game. */
export const GOALS = [killingTheQuarry, carryingOutThePrize, bringingOutLoot, breakingIn, holdingTheField];

/** The providers of a turn-based battle on an empty board of hexes, its dice given. */
export function tacticalContext(random: RandomSource, board: Board = boardOf()): TacticalContext {
  const space = new HexSpace(board);
  const tactics = new StandardTacticalRules();
  const walk = new BandOnFoot(board, space, () => USUAL_PACE, tactics);
  return { space, walk, duty: new WalkingRounds(walk, () => USUAL_PACE), tactics, edges: [flanking, farOff, soreKnuckles], traits: TRAIT_KINDS, stops: [besideAnEnemy, atWhatTheyTakeUp], turns: new AlternatingTurns(), allowance: new ActionPoints(), goals: GOALS, playback: USUAL_PLAYBACK, random };
}
