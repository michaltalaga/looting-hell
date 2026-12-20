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
  | { readonly type: "retreated"; readonly sideId: SideId };

/** Everything a turn-based battle announces: its facts, and the commands it turned down. */
export type TacticalSessionEvent = TacticalEvent | { readonly type: "tacticalRefused"; readonly refusal: TacticalRefusal };
