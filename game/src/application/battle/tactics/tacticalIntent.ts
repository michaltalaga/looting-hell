import type { Point } from "../../../domain/battle/point";
import type { EndByHandIntent } from "../../debug/endByHand";

/** What a player asks for on the turn-based battle's screen. */
export type TacticalIntent =
  // Setting up: choose which fighter to set down next. Fighting: make it the one acting.
  | { readonly type: "chooseFighter"; readonly fighterId: string }
  // A click on the board: set the chosen fighter down there, or walk the one acting there.
  | { readonly type: "pointAtCell"; readonly at: Point }
  // A click on a fighter on the board: one's own is chosen, an enemy is struck.
  | { readonly type: "pointAtFighter"; readonly fighterId: string }
  | { readonly type: "placeRest" }
  | { readonly type: "startBattle" }
  | { readonly type: "endActivation" }
  | { readonly type: "retreat" }
  // Whoever makes the game picks how the battle ends, and ends it so.
  | EndByHandIntent
  | { readonly type: "endByHand" }
  // Back to how the battle stood after one of its steps.
  | { readonly type: "goBack"; readonly to: number }
  // Once the battle is over: back to the camp with its report.
  | { readonly type: "leave" };
