import type { Theme } from "../domain/model/theme";
import type { TilesOf } from "../presentation/battle/babylon/boardGround";
import { HexGround } from "../rules/battle/hexGround";
import { HEX_SIZE } from "../rules/battle/hexLattice";
import { HexSpace } from "../rules/battle/hexSpace";
import type { BattleFields } from "./battlefieldProviders";
import { battlefieldOf, freeBattlefieldOf, hexesOver } from "./battlefieldProviders";
import { FREE_ONLY } from "./theme";

/** How fighters move over the ground of a trial battle: from hex to hex, or anywhere, on ground that shows no cells. */
export type TrialMovement = "hexes" | "free";
export const TRIAL_MOVEMENTS: readonly { readonly id: TrialMovement; readonly name: string }[] = [{ id: "hexes", name: "Hexes" }, { id: "free", name: "Free movement" }];
/** What in the address picks it. */
export const MOVEMENT_CHOICE = "move";

/** The battlefields of a theme for each way to move, as what stands on them is made to fit it. */
export const FIELDS_FOR: Readonly<Record<TrialMovement, (theme: Theme) => BattleFields>> = { hexes: battlefieldOf, free: freeBattlefieldOf };

/** The cells that the ground is drawn in for each. Where none are to be noticed they are small, so that patches of mud or stone look as they happen to be, not cut out in hexes as large as a step. */
export const TILES_FOR: Readonly<Record<TrialMovement, TilesOf>> = { hexes: hexesOver, free: ({ width, depth }) => new HexSpace({ width, depth, obstacles: [] }, new HexGround({ width, depth }, HEX_SIZE / 3)) };

/** The ways to move that a place offers: both, but where its houses fit no hexes. */
export function movementsAt(placeId: string): typeof TRIAL_MOVEMENTS {
  return TRIAL_MOVEMENTS.filter(({ id }) => id === "free" || !FREE_ONLY.has(placeId));
}

/** The way to move asked for in the address (`?move=free`), if this place offers it; else the first it offers. */
export function movementFrom(search: string, placeId: string): TrialMovement {
  const asked = new URLSearchParams(search).get(MOVEMENT_CHOICE);
  const offered = movementsAt(placeId);
  return (offered.find(({ id }) => id === asked) ?? (offered[0] as (typeof offered)[number])).id;
}
