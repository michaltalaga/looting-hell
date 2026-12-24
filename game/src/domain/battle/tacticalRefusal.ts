/** Why a command of a turn-based battle can't go ahead. Presentation turns these into words. */
export type TacticalRefusal =
  | { readonly code: "unknownSide"; readonly sideId: string }
  | { readonly code: "unknownFighter"; readonly fighterId: string }
  | { readonly code: "notYourFighter"; readonly fighterId: string }
  | { readonly code: "fighterDown"; readonly fighterId: string }
  | { readonly code: "notAnEnemy"; readonly fighterId: string }
  | { readonly code: "noRoom" }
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
