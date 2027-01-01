import type { Point } from "../../../domain/battle/point";
import type { EndByHandIntent } from "./endByHandModel";

/** What the player points at on the board: a spot, a fighter, a door, something worth taking or what is to be broken down. */
export type BoardIntent = Extract<TacticalIntent, { type: "pointAtCell" | "pointAtFighter" | "pointAtDoor" | "pointAtFind" | "pointAtBarrier" }>;

/** What a player asks for on the turn-based battle's screen. */
export type TacticalIntent =
  // Walking about freely: pick this fighter alone, or add them to those picked, or take them out again. Fighting: make them the one acting, or, added once more, let them go.
  | { readonly type: "chooseFighter"; readonly fighterId: string; readonly add?: boolean }
  // The same with the one who comes after, or before, whoever was chosen last, passing over those who can do nothing more.
  | { readonly type: "nextFighter"; readonly back?: boolean }
  // Walking about freely: pick all of these, instead of those picked before or beside them.
  | { readonly type: "pickFighters"; readonly fighterIds: readonly string[]; readonly add?: boolean }
  | { readonly type: "pickEverybody" }
  // Walking about freely: time stops, or goes on.
  | { readonly type: "pause"; readonly paused: boolean }
  // A click on the board: those picked go there, or the one acting walks there.
  | { readonly type: "pointAtCell"; readonly at: Point }
  // A click on a fighter on the board: one's own is chosen, an enemy is attacked.
  | { readonly type: "pointAtFighter"; readonly fighterId: string; readonly add?: boolean }
  // A click on a door: one of those picked goes to open or close it, or the one acting does.
  | { readonly type: "pointAtDoor"; readonly doorId: string }
  // A click on something worth taking, or on its name over it: one of those picked goes to take it up, or the one acting does.
  | { readonly type: "pointAtFind"; readonly findId: string }
  // A click on what stands in the way, or on its name over it: those picked go to break it down.
  | { readonly type: "pointAtBarrier" }
  // This one puts down what is in both their hands.
  | { readonly type: "putDown"; readonly fighterId: string }
  // This one does something of their own: a call at once; a blow at the enemy the player clicks next, or a plain one after all, asked for again.
  | { readonly type: "askFor"; readonly fighterId: string; readonly traitId: string }
  // This one loads this weapon again, which they have shot with.
  | { readonly type: "load"; readonly fighterId: string; readonly weaponId: string }
  | { readonly type: "endActivation" }
  // Nobody is picked any more, or in a fight chosen to act. What was ordered ahead and hasn't begun yet is taken back before that, one thing at a time.
  | { readonly type: "letGo" }
  | { readonly type: "retreat" }
  // Nobody of the enemy is left: the player has seen enough of the field, and the battle is won.
  | { readonly type: "finish" }
  // Whoever makes the game picks how the battle ends, and ends it so.
  | EndByHandIntent
  | { readonly type: "endByHand" }
  // Back to how the battle stood after one of its steps.
  | { readonly type: "goBack"; readonly to: number }
  // Once the battle is over: back to the camp with its report.
  | { readonly type: "leave" };
