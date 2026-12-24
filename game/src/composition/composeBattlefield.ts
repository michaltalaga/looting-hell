import type { BattleState } from "../domain/battle/battleState";
import type { GridSpace } from "../domain/battle/ports/gridSpace";
import type { PropDefinition, TerrainType } from "../domain/model/battlefield";
import type { RandomSource } from "../domain/ports/randomSource";
import { HexSpace } from "../rules/battle/hexSpace";
import { boardsOf } from "./battlefieldProviders";

/** A battlefield with nobody on it, as a turn-based battle would find it: what a stage draws. */
export interface EmptyBattlefield {
  readonly state: BattleState;
  readonly space: GridSpace;
  readonly props: readonly PropDefinition[];
}

/** Makes a battlefield of this kind as the game does, or says what is wrong with the kind. The same dice give the same one. */
export function composeBattlefield(terrain: TerrainType, props: readonly PropDefinition[], random: RandomSource): EmptyBattlefield | { readonly problems: readonly string[] } {
  const boards = boardsOf({ terrains: [terrain], props });
  if ("problems" in boards) return boards;
  const board = boards.generator.generate(terrain, props, random);
  return { state: { board, sides: [], fighters: [], clock: 0, nextSerial: 1, winner: null }, space: new HexSpace(board), props };
}
