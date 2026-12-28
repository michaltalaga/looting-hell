import type { Point } from "./point";

/** Every change of a battle that a side asks for: where its fighters go while it walks about freely, and its activations in a fight; it may also leave the field, or be done with one that is theirs, and whoever makes the game may end the battle as they like. */
export type TacticalCommand =
  /** All of these walk to a spot together, each to a place of their own there. */
  | { readonly type: "send"; readonly sideId: string; readonly fighterIds: readonly string[]; readonly to: Point }
  /** All of these go for an enemy who knows nothing of them: whoever comes near enough first strikes, and the fight begins. */
  | { readonly type: "attack"; readonly sideId: string; readonly fighterIds: readonly string[]; readonly targetId: string }
  /** Opens a door, or closes an open one: the nearest of these goes there to do it; in a fight, the one acting does it from where they stand, right beside it. */
  | { readonly type: "useDoor"; readonly sideId: string; readonly fighterIds: readonly string[]; readonly doorId: string }
  | { readonly type: "activate"; readonly sideId: string; readonly fighterId: string }
  | { readonly type: "walk"; readonly sideId: string; readonly fighterId: string; readonly to: Point }
  | { readonly type: "strike"; readonly sideId: string; readonly fighterId: string; readonly targetId: string }
  | { readonly type: "endActivation"; readonly sideId: string }
  | { readonly type: "retreat"; readonly sideId: string }
  /** This side has the field to itself, and has seen enough of it: the battle is won. */
  | { readonly type: "finish"; readonly sideId: string }
  /** This side wins, and these fall, each with the injury it leaves them, or null where that is rolled after the battle. */
  | { readonly type: "endAs"; readonly winnerId: string; readonly fallen: Readonly<Record<string, string | null>> };
