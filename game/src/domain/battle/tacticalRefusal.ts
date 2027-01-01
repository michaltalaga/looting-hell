/** Why a command of a turn-based battle can't go ahead. Presentation turns these into words. */
export type TacticalRefusal =
  | { readonly code: "unknownSide"; readonly sideId: string }
  | { readonly code: "unknownFighter"; readonly fighterId: string }
  | { readonly code: "notYourFighter"; readonly fighterId: string }
  | { readonly code: "fighterDown"; readonly fighterId: string }
  | { readonly code: "notAnEnemy"; readonly fighterId: string }
  | { readonly code: "wrongPhase" }
  | { readonly code: "notYourTurn" }
  | { readonly code: "enemyStanding" }
  | { readonly code: "stillMoving" }
  | { readonly code: "nobodySent" }
  /** Somebody has the side's permit in their hands, or has asked for it. */
  | { readonly code: "permitShown" }
  /** There is a fight on, which comes first. */
  | { readonly code: "stillFought" }
  /** Nothing stands in the side's way that it could break down. */
  | { readonly code: "nothingToBreakDown" }
  | { readonly code: "unknownDoor"; readonly doorId: string }
  | { readonly code: "notAtDoor" }
  | { readonly code: "doorwayTaken" }
  | { readonly code: "unknownFind"; readonly findId: string }
  /** What they carry leaves them none for this. */
  | { readonly code: "noRoom" }
  /** Something is in both their hands. */
  | { readonly code: "handsFull"; readonly fighterId: string }
  | { readonly code: "handsFree"; readonly fighterId: string }
  | { readonly code: "notInFight"; readonly fighterId: string }
  | { readonly code: "alreadyActed"; readonly fighterId: string }
  | { readonly code: "anotherActing"; readonly fighterId: string }
  | { readonly code: "notActing"; readonly fighterId: string }
  /** Whoever acts has done something in their turn, so it can't be taken back. */
  | { readonly code: "alreadyBegun"; readonly fighterId: string }
  | { readonly code: "tooFar" }
  /** Whoever acts has fewer action points left than this takes, or the cheapest blow that would do. */
  | { readonly code: "tooFewPoints"; readonly needs: number }
  /** They have no such trait, or none that is asked for so. */
  | { readonly code: "unknownTrait"; readonly traitId: string }
  /** They have no such weapon, or it is loaded. */
  | { readonly code: "nothingToLoad"; readonly weaponId: string }
  /** They have been stunned, and can't be again before they have acted. */
  | { readonly code: "stunnedLately"; readonly fighterId: string }
  /** Whoever acts has asked for this trait in their turn already. */
  | { readonly code: "alreadyUsed"; readonly traitId: string }
  /** Whoever acts has done all that a turn allows. */
  | { readonly code: "nothingLeft" };
