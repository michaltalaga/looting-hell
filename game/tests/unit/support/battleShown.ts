import { boardShown } from "../../../src/application/battle/tactics/picture/boardShown";
import { FightersShown } from "../../../src/application/battle/tactics/picture/fightersShown";
import type { FieldPicture, FighterShown } from "../../../src/application/view/battle/battlePicture";
import { emptyField, isStanding } from "../../../src/application/view/battle/battlePicture";
import type { BoardPicture } from "../../../src/application/view/battle/boardPicture";
import type { BattleFighter, BattleState } from "../../../src/domain/battle/battleState";
import type { Board } from "../../../src/domain/battle/board";
import type { PropDefinition } from "../../../src/domain/model/battlefield";
import { battleOf, boardOf, fighterOf } from "./battleFixtures";

/** Those of a battle as its picture has them; the south is the player's own side. */
export function shownFighters(battle: BattleState, pack: string | null = null): readonly FighterShown[] {
  const people = new FightersShown({ sideId: "south", kindOf: () => null, pack });
  return battle.fighters.map((fighter) => people.of(fighter, battle));
}

/** This fighter as a battle's picture has it. */
export const asShown = (fighter: BattleFighter): FighterShown => shownFighters(battleOf([fighter]))[0] as FighterShown;

/** One made up for a test, as a battle's picture has it. */
export const shownFighter = (id: string, sideId: string, more: Partial<BattleFighter> = {}): FighterShown => asShown(fighterOf(id, sideId, more));

/** A board as a battle's picture has it, on which these props stand. */
export const shownBoard = (more: Partial<Board> = {}, props: readonly PropDefinition[] = []): BoardPicture => boardShown(boardOf(more), props);

/** The field of a battle with these on it. */
export function fieldOf(fighters: readonly FighterShown[] = [], more: Partial<FieldPicture> = {}): FieldPicture {
  return { ...emptyField(more.board ?? shownBoard()), fighters, fallen: fighters.filter((fighter) => !isStanding(fighter)), ...more };
}
