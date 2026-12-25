import type { WentBack } from "../steps";
import type { BattleFighterId, SideId } from "./battleState";
import type { Point } from "./point";
import type { TacticalRefusal } from "./tacticalRefusal";
import type { TacticalState } from "./tacticalState";

/** What a strike came to. */
export type StrikeResult = "missed" | "wounded";

/**
 * What happens in a turn-based battle, one fact at a time. An event holds what came of the rules and the dice, so events
 * alone make the battle's state (`applyTacticalEvent`): a battle can be gone back in, and told again long after it.
 * The view, sound and the statistics listen.
 */
export type TacticalFact =
  /** A battle's chronicle opens with it as it stood, before anyone was set down by hand. */
  | { readonly type: "battleOpened"; readonly battle: TacticalState }
  | { readonly type: "deployed"; readonly fighterId: BattleFighterId; readonly at: Point }
  | { readonly type: "battleStarted" }
  /** A round begins, this side the first to act in it. */
  | { readonly type: "roundStarted"; readonly round: number; readonly sideId: SideId }
  | { readonly type: "activated"; readonly fighterId: BattleFighterId }
  /** A fighter set out through these cells, the last the one it stops on. */
  | { readonly type: "walked"; readonly fighterId: BattleFighterId; readonly steps: number; readonly route: readonly Point[] }
  // A strike began. What it came to is announced as `struck` once its blow lands.
  | { readonly type: "swung"; readonly attackerId: BattleFighterId; readonly defenderId: BattleFighterId; readonly weaponId: string }
  | { readonly type: "struck"; readonly attackerId: BattleFighterId; readonly defenderId: BattleFighterId; readonly weaponId: string; readonly result: StrikeResult; readonly wounds: number }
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
  /** Whoever makes the game ended the battle as they liked: blows on their way are called off, and these injuries await those who fall now, or fell before. Who falls and who wins follows as events of its own. */
  | { readonly type: "endedByHand"; readonly injuries: Readonly<Record<BattleFighterId, string>> }
  /** A fighter fell, to nobody where the battle was ended by hand. */
  | { readonly type: "fighterDown"; readonly fighterId: BattleFighterId; readonly by: BattleFighterId | null }
  /** A fighter has acted. It is this side's turn next; nobody's once everyone has acted, and a new round begins. */
  | { readonly type: "activationEnded"; readonly fighterId: BattleFighterId; readonly next: SideId | null }
  | { readonly type: "retreated"; readonly sideId: SideId }
  | { readonly type: "battleWon"; readonly sideId: SideId };

/** Everything a turn-based battle announces after a change: what happened in it, and that it went back to an earlier moment. */
export type TacticalEvent = TacticalFact | WentBack;

/** What one strike's dice did. */
export type StrikeRolled = Extract<TacticalFact, { type: "strikeRolled" }>;

/** Everything a turn-based battle announces: its facts, and the commands it turned down. */
export type TacticalSessionEvent = TacticalEvent | { readonly type: "tacticalRefused"; readonly refusal: TacticalRefusal };
