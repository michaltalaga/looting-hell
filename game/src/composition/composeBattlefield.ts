import { boardShown } from "../application/battle/tactics/picture/boardShown";
import type { FieldPicture } from "../application/view/battle/battlePicture";
import { emptyField } from "../application/view/battle/battlePicture";
import type { GridSpace } from "../domain/battle/ports/gridSpace";
import type { FieldSize, PropDefinition, TerrainType } from "../domain/model/battlefield";
import type { RandomSource } from "../domain/ports/randomSource";
import { boardsOf, gridOf, inSize } from "./battlefieldProviders";

/** A battlefield with nobody on it, as a turn-based battle would find it. */
export interface EmptyBattlefield {
  /** What a stage draws. */
  readonly field: FieldPicture;
  readonly space: GridSpace;
  readonly props: readonly PropDefinition[];
}

/** Makes a battlefield of this kind as the game does, in this size or the kind's own, or says what is wrong with the kind. The same dice give the same one. */
export function composeBattlefield(terrain: TerrainType, props: readonly PropDefinition[], random: RandomSource, size?: FieldSize): EmptyBattlefield | { readonly problems: readonly string[] } {
  const boards = boardsOf({ terrains: [terrain], props });
  if ("problems" in boards) return boards;
  const board = boards.generator.generate(inSize(terrain, size), props, random);
  return { field: emptyField(boardShown(board, props)), space: gridOf(board), props };
}
