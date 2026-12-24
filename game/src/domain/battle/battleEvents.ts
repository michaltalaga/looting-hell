import type { BattleFighterId, Order, SideId } from "./battleState";
import type { Point } from "./point";

/** What a strike came to. */
export type StrikeResult = "missed" | "blocked" | "wounded";

/** Facts a battle announces after a change. The view, sound and the battle log listen. */
export type BattleEvent =
  | { readonly type: "fighterPlaced"; readonly fighterId: BattleFighterId }
  | { readonly type: "sideCleared"; readonly sideId: SideId }
  | { readonly type: "orderGiven"; readonly fighterId: BattleFighterId; readonly order: Order }
  // A strike began. What it came to is announced as `struck` once its blow lands.
  | { readonly type: "swung"; readonly attackerId: BattleFighterId; readonly defenderId: BattleFighterId }
  | { readonly type: "struck"; readonly attackerId: BattleFighterId; readonly defenderId: BattleFighterId; readonly result: StrikeResult; readonly wounds: number }
  | { readonly type: "fighterDown"; readonly fighterId: BattleFighterId }
  // A bomb went off here; `hit` lost wounds to it, and those it felled are announced as down after this.
  | { readonly type: "bombed"; readonly at: Point; readonly hit: readonly BattleFighterId[] }
  | { readonly type: "statsChanged"; readonly fighterId: BattleFighterId }
  | { readonly type: "battleWon"; readonly sideId: SideId };
