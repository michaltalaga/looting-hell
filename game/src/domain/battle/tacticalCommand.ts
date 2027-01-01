import type { Point } from "./point";

/** Every change of a battle that a side asks for: where its fighters go while it walks about freely, what they take up and put down, and its activations in a fight; it may also leave the field, or be done with one that is theirs, and whoever makes the game may end the battle as they like. */
export type TacticalCommand =
  /** All of these walk to a spot together, each to a place of their own there. */
  | { readonly type: "send"; readonly sideId: string; readonly fighterIds: readonly string[]; readonly to: Point }
  /** All of these go for an enemy who knows nothing of them: whoever comes near enough first strikes, and the fight begins. */
  | { readonly type: "attack"; readonly sideId: string; readonly fighterIds: readonly string[]; readonly targetId: string }
  /** Opens a door, or closes an open one: the nearest of these goes there to do it; in a fight, the one acting does it from where they stand, right beside it. */
  | { readonly type: "useDoor"; readonly sideId: string; readonly fighterIds: readonly string[]; readonly doorId: string }
  /** All of these go to what stands in the way of their side, and strike it until it is broken down. */
  | { readonly type: "batter"; readonly sideId: string; readonly fighterIds: readonly string[] }
  /** Whoever of these is nearest to something worth taking and has room for it goes there and takes it up. */
  | { readonly type: "takeUp"; readonly sideId: string; readonly fighterIds: readonly string[]; readonly findId: string }
  /** This one puts down beside them what is in both their hands; in a fight, it has to be the one acting. */
  | { readonly type: "putDown"; readonly sideId: string; readonly fighterId: string }
  | { readonly type: "activate"; readonly sideId: string; readonly fighterId: string }
  /** Whoever is acting isn't after all, as long as they have done nothing: anybody of the side may be activated instead, them too. */
  | { readonly type: "deactivate"; readonly sideId: string }
  | { readonly type: "walk"; readonly sideId: string; readonly fighterId: string; readonly to: Point }
  /** `trait`: which of their traits to do it with, by its id, for one who does something else than strike a plain blow. */
  | { readonly type: "strike"; readonly sideId: string; readonly fighterId: string; readonly targetId: string; readonly trait?: string }
  /** This one calls somebody with one of their traits, as by ringing a bell; in a fight, it has to be the one acting. */
  | { readonly type: "call"; readonly sideId: string; readonly fighterId: string; readonly trait: string }
  /** The one acting loads this weapon of theirs again, which they have shot with. */
  | { readonly type: "load"; readonly sideId: string; readonly fighterId: string; readonly weaponId: string }
  | { readonly type: "endActivation"; readonly sideId: string }
  | { readonly type: "retreat"; readonly sideId: string }
  /** This side has the field to itself and has seen enough of it, or has killed the one it came for: the battle is won. */
  | { readonly type: "finish"; readonly sideId: string }
  /** This side wins, and these fall, each with the injury it leaves them, or null where that is rolled after the battle. */
  | { readonly type: "endAs"; readonly winnerId: string; readonly fallen: Readonly<Record<string, string | null>> };
