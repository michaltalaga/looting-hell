import type { BattleFighter, BattleFighterId, BattleState, SideId } from "./battleState";
import type { Point } from "./point";
import type { Weapon } from "./weapon";

/** Where a turn-based battle is: sides setting up, fighting, or over. */
export type TacticalPhase = "deployment" | "fighting" | "over";

/** The fighter acting now and what it has done so far: cells walked, and whether it has struck. */
export interface Activation {
  readonly fighterId: BattleFighterId;
  readonly walked: number;
  readonly struck: boolean;
}

/** Where one side may set its fighters down: the centres of its cells. */
export interface DeploymentZone {
  readonly sideId: SideId;
  readonly cells: readonly Point[];
}

/**
 * A battle fought in turns on a grid, by alternating activations: the sides take turns to activate one
 * fighter each, which walks and strikes, until every standing fighter has acted; then a new round begins.
 */
export interface TacticalState {
  /** The board, the sides and the fighters set down; fighters walk and strike in it as in any battle. */
  readonly battle: BattleState;
  readonly phase: TacticalPhase;
  /** Fighters not yet set down. */
  readonly reserve: readonly BattleFighter[];
  readonly zones: readonly DeploymentZone[];
  /** Rounds begun, 0 while setting up. */
  readonly round: number;
  /** The side whose turn it is to activate a fighter. */
  readonly sideToAct: SideId;
  readonly activation: Activation | null;
  /** Fighters that have had their activation this round. */
  readonly spent: readonly BattleFighterId[];
  /** How many enemies each fighter has felled. */
  readonly takedowns: Readonly<Record<BattleFighterId, number>>;
  /** The side that left the field, if one did. */
  readonly retreated: SideId | null;
  /** The injury falling left a fighter, where it is settled already, as in a battle ended by hand. Everybody else's is rolled after the battle. */
  readonly injuries?: Readonly<Record<BattleFighterId, string>>;
  /** The weapons each fighter carries; one with none fights with the rules' bare hands. */
  readonly arms: Readonly<Record<BattleFighterId, readonly Weapon[]>>;
}

/** A side's fighters, those still to be set down first. */
export function fightersOf({ reserve, battle }: TacticalState, sideId: SideId): readonly BattleFighter[] {
  return [...reserve, ...battle.fighters].filter((fighter) => fighter.sideId === sideId);
}

export function zoneOf(state: TacticalState, sideId: SideId): readonly Point[] {
  return state.zones.find((zone) => zone.sideId === sideId)?.cells ?? [];
}
