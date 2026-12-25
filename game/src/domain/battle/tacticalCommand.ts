import type { Point } from "./point";

/** Every change of a turn-based battle: setting fighters down, starting, and each side's activations; a side may also leave the field, and whoever makes the game may end it as they like. */
export type TacticalCommand =
  | { readonly type: "deploy"; readonly sideId: string; readonly fighterId: string; readonly at: Point }
  | { readonly type: "startBattle" }
  | { readonly type: "activate"; readonly sideId: string; readonly fighterId: string }
  | { readonly type: "walk"; readonly sideId: string; readonly fighterId: string; readonly to: Point }
  | { readonly type: "strike"; readonly sideId: string; readonly fighterId: string; readonly targetId: string }
  | { readonly type: "endActivation"; readonly sideId: string }
  | { readonly type: "retreat"; readonly sideId: string }
  /** This side wins, and these fall, each with the injury it leaves them, or null where that is rolled after the battle. */
  | { readonly type: "endAs"; readonly winnerId: string; readonly fallen: Readonly<Record<string, string | null>> };
