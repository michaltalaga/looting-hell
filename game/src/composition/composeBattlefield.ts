import type { BattleState } from "../domain/battle/battleState";
import type { GridSpace } from "../domain/battle/ports/gridSpace";
import type { FieldSize, PropDefinition, TerrainType } from "../domain/model/battlefield";
import type { RandomSource } from "../domain/ports/randomSource";
import { boardsOf, gridOf, inSize } from "./battlefieldProviders";

/** A battlefield with nobody on it, as a turn-based battle would find it: what a stage draws. */
export interface EmptyBattlefield {
  readonly state: BattleState;
  readonly space: GridSpace;
  readonly props: readonly PropDefinition[];
}

/** Makes a battlefield of this kind as the game does, in this size or the kind's own, or says what is wrong with the kind. The same dice give the same one. */
export function composeBattlefield(terrain: TerrainType, props: readonly PropDefinition[], random: RandomSource, size?: FieldSize): EmptyBattlefield | { readonly problems: readonly string[] } {
  const boards = boardsOf({ terrains: [terrain], props });
  if ("problems" in boards) return boards;
  const board = boards.generator.generate(inSize(terrain, size), props, random);
  return { state: { board, sides: [], fighters: [], clock: 0, winner: null }, space: gridOf(board), props };
}
