import type { MovementChoice, MovementId } from "../application/options/movementChoice";
import type { BattlefieldContent } from "../domain/model/battlefield";
import { fitsHexes } from "../domain/model/battlefield";

/** The ways to get about in battles, the game's own first. Hexes, which missions were fought on until 2026-12-28, are kept beside it until Michal has played some without; then they go, and this choice with them. */
export const MOVEMENTS: readonly [MovementChoice, ...MovementChoice[]] = [{ id: "free", name: "Free" }, { id: "hexes", name: "Hexes" }];
/** What in a page's address picks one, whatever was chosen last. */
export const MOVEMENT_CHOICE = "move";

/** Those of them that all of these kinds of battlefield can be fought with: not hexes, where one doesn't fit them. */
export function movementsOn({ terrains, props }: BattlefieldContent): readonly MovementChoice[] {
  return MOVEMENTS.filter(({ id }) => id !== "hexes" || terrains.every((terrain) => fitsHexes(terrain, props)));
}

/** The way that was asked for, where these kinds of battlefield can be fought with it, or else the first they can be. */
export function movementOn(battlefield: BattlefieldContent, asked: string | null): MovementId {
  return (movementsOn(battlefield).find(({ id }) => id === asked) ?? MOVEMENTS[0]).id;
}
