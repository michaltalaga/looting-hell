import type { MovementChoice } from "../application/options/movementChoice";

/** The ways to get about in battles, the game's own first. Hexes, which missions were fought on until 2026-12-28, are kept beside it until Michal has played some without; then they go, and this choice with them. */
export const MOVEMENTS: readonly [MovementChoice, ...MovementChoice[]] = [{ id: "free", name: "Free" }, { id: "hexes", name: "Hexes" }];
/** What in a page's address picks one, whatever was chosen last. */
export const MOVEMENT_CHOICE = "move";
