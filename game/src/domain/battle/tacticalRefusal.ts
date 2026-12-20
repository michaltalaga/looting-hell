import type { BattleRefusal } from "./battleRefusal";

/** Why a command of a turn-based battle can't go ahead: those of any battle, and its turns'. */
export type TacticalRefusal =
  | BattleRefusal
  | { readonly code: "wrongPhase" }
  | { readonly code: "notYourTurn" }
  | { readonly code: "stillMoving" }
  | { readonly code: "outOfZone" }
  | { readonly code: "reserveLeft" }
  | { readonly code: "alreadyActed"; readonly fighterId: string }
  | { readonly code: "anotherActing"; readonly fighterId: string }
  | { readonly code: "notActing"; readonly fighterId: string }
  | { readonly code: "tooFar" }
  | { readonly code: "alreadyStruck" };
