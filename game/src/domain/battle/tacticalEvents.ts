import type { BattleEvent } from "./battleEvents";
import type { BattleFighterId, SideId } from "./battleState";
import type { TacticalRefusal } from "./tacticalRefusal";

/** Facts a turn-based battle announces: those of any battle, and its turns. */
export type TacticalEvent =
  | BattleEvent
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
