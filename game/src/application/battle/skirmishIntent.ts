import type { Point } from "../../domain/battle/point";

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
  | { readonly type: "togglePause" };
