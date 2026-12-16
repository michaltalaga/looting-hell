import type { QuarterTurns } from "../../domain/battle/board";
import type { Point } from "../../domain/battle/point";
import type { Stats } from "../../domain/model/stats";

/** Who commands a side in a skirmish. */
export type Commander = "player" | "computer";

/** What a player asks for on the skirmish screen. */
export type SkirmishIntent =
  | { readonly type: "chooseTerrain"; readonly terrainId: string }
  | { readonly type: "newBoard" }
  | { readonly type: "chooseWarband"; readonly sideId: string; readonly warbandTypeId: string }
  | { readonly type: "addFighter"; readonly sideId: string; readonly recruitId: string }
  | { readonly type: "clearSide"; readonly sideId: string }
  | { readonly type: "setCommander"; readonly sideId: string; readonly commander: Commander }
  | { readonly type: "selectSide"; readonly sideId: string }
  | { readonly type: "deselect" }
  | { readonly type: "pointAtGround"; readonly at: Point }
  | { readonly type: "pointAtFighter"; readonly fighterId: string; readonly add: boolean }
  | { readonly type: "togglePause" }
  // Arms bombs, or puts them away: while armed, a click on the board drops one there.
  | { readonly type: "armBomb" }
  // Trying things out: set a fighter or a prop down exactly here, take a prop away, change a fighter's stats.
  | { readonly type: "placeFighterAt"; readonly sideId: string; readonly recruitId: string; readonly at: Point }
  | { readonly type: "placePropAt"; readonly propId: string; readonly at: Point; readonly turn: QuarterTurns }
  | { readonly type: "removePropAt"; readonly at: Point }
  | { readonly type: "setStats"; readonly fighterId: string; readonly stats: Stats };
