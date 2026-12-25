import type { BattleFighterId, SideId } from "./battleState";
import type { TacticalRefusal } from "./tacticalRefusal";

/** What a strike came to. */
export type StrikeResult = "missed" | "wounded";

/** Facts a turn-based battle announces after a change. The view, sound and the battle log listen. */
export type TacticalEvent =
  // A strike began. What it came to is announced as `struck` once its blow lands.
  | { readonly type: "swung"; readonly attackerId: BattleFighterId; readonly defenderId: BattleFighterId; readonly weaponId: string }
  | { readonly type: "struck"; readonly attackerId: BattleFighterId; readonly defenderId: BattleFighterId; readonly weaponId: string; readonly result: StrikeResult; readonly wounds: number }
  | { readonly type: "fighterDown"; readonly fighterId: BattleFighterId }
  | { readonly type: "battleWon"; readonly sideId: SideId }
  | { readonly type: "deployed"; readonly fighterId: BattleFighterId }
  | { readonly type: "battleStarted" }
  | { readonly type: "roundStarted"; readonly round: number }
  | { readonly type: "activated"; readonly fighterId: BattleFighterId }
  | { readonly type: "walked"; readonly fighterId: BattleFighterId; readonly steps: number }
  | { readonly type: "activationEnded"; readonly fighterId: BattleFighterId }
  | {
    readonly type: "strikeRolled";
    readonly attackerId: BattleFighterId;
    readonly defenderId: BattleFighterId;
    readonly weaponName: string;
    readonly attacks: number;
    readonly hits: number;
    readonly criticals: number;
    readonly wounds: number;
  }
  | { readonly type: "retreated"; readonly sideId: SideId };

/** What one strike's dice did. */
export type StrikeRolled = Extract<TacticalEvent, { type: "strikeRolled" }>;

/** Everything a turn-based battle announces: its facts, and the commands it turned down. */
export type TacticalSessionEvent = TacticalEvent | { readonly type: "tacticalRefused"; readonly refusal: TacticalRefusal };
