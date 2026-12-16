/** Why a battle command can't go ahead. Presentation turns these into words. */
export type BattleRefusal =
  | { readonly code: "unknownSide"; readonly sideId: string }
  | { readonly code: "unknownRecruit"; readonly recruitId: string }
  | { readonly code: "unknownFighter"; readonly fighterId: string }
  | { readonly code: "notYourFighter"; readonly fighterId: string }
  | { readonly code: "fighterDown"; readonly fighterId: string }
  | { readonly code: "notAnEnemy"; readonly fighterId: string }
  | { readonly code: "noRoom" }
  | { readonly code: "offBoard" }
  | { readonly code: "unreachable" };
