import type { MovementChoice, MovementId } from "../application/options/movementChoice";
import { MOVEMENT_CHOICE, MOVEMENTS } from "./movements";
import { FREE_ONLY } from "./theme";

/** The ways to get about that a place of the trial battle offers: all, but where its houses fit no hexes. */
export function movementsAt(placeId: string): readonly MovementChoice[] {
  return MOVEMENTS.filter(({ id }) => id === "free" || !FREE_ONLY.has(placeId));
}

/** The one asked for in the address (`?move=hexes`), if this place offers it; else the first it offers. */
export function movementFrom(search: string, placeId: string): MovementId {
  const asked = new URLSearchParams(search).get(MOVEMENT_CHOICE);
  return (movementsAt(placeId).find(({ id }) => id === asked) ?? MOVEMENTS[0]).id;
}
