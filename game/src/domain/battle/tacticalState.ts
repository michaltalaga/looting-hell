import type { BattleFighter, BattleFighterId, BattleState, SideId } from "./battleState";
import { isStanding, lastSideStanding } from "./battleState";
import type { DoorId } from "./board";
import type { PermitDue } from "./permit";
import type { Point } from "./point";
import type { Weapon } from "./weapon";

/** Where a battle is: the first side walking about freely, as nobody knows of it, a fight in turns, or over. */
export type TacticalPhase = "walking" | "fighting" | "over";

/** Something that whoever acts has done in their turn; `trait` is the one they asked for in it, by id, if any. */
export type Deed =
  | { readonly type: "walk"; readonly steps: number }
  | { readonly type: "strike"; readonly points: number; readonly trait?: string }
  | { readonly type: "call"; readonly points: number; readonly trait: string }
  | { readonly type: "load"; readonly points: number }
  | { readonly type: "useDoor" | "putDown" };

/** The fighter acting now, and what it has done so far, in order. */
export interface Activation {
  readonly fighterId: BattleFighterId;
  readonly did: readonly Deed[];
  /** Whether it is the blow of one who attacks before anybody knew: it is nobody's turn, and the first round begins only after it. */
  readonly isFree?: boolean;
}

/** The round a group walks while they keep watch: from each spot to the next, and from the last to the first again. One spot alone: they stay there, and come back to it. */
export interface Patrol {
  readonly who: readonly BattleFighterId[];
  readonly stops: readonly Point[];
}

/** What a group who keep watch heard: they go to see what it was, until they have been there or notice somebody. */
export interface Alarm {
  readonly who: readonly BattleFighterId[];
  /** Where it came from. */
  readonly from: Point;
}

/** What somebody is sent to a door for: to open it, or to close it. */
export interface DoorErrand {
  readonly doorId: DoorId;
  readonly opens: boolean;
}

/**
 * A battle on a grid. Its first side walks about in real time until one of those who watch notices it, or it attacks.
 * Then they fight in turns, by alternating activations: the sides take turns to activate one fighter each, which walks
 * and strikes for as long as their action points last, until everybody in the fight has acted; then a new round begins. Once nobody is left who knows of the
 * first side, it walks about freely again; with nobody of the other side left at all, until it has seen enough.
 */
export interface TacticalState {
  /** The board, the sides and their fighters, who walk and strike in it. */
  readonly battle: BattleState;
  readonly phase: TacticalPhase;
  /** Those who keep watch together, in groups: what one of a group notices, all of it know. */
  readonly watches: readonly (readonly BattleFighterId[])[];
  /** The rounds those groups walk, until they notice somebody; none: all of them stand where they are. */
  readonly patrols?: readonly Patrol[];
  /** What some of those groups have heard and are on their way to see; none: nothing. */
  readonly alarms?: readonly Alarm[];
  /** Those of them who haven't noticed anybody yet: they take no part in a fight, and stand where they are while there is one, unless they heard it. */
  readonly unaware: readonly BattleFighterId[];
  /** Those of them who keep something there and don't leave it, whatever they hear; none: nobody does. */
  readonly keeping?: readonly BattleFighterId[];
  /** Those of them who let the first side pass once they have seen its permit; none: nobody does. */
  readonly permit?: PermitDue;
  /** Those of them whom the first side has had in sight as it walked about freely, or one of their group; none: nobody. */
  readonly sighted?: readonly BattleFighterId[];
  /** Who, while walking about freely, is on the way to attack whom. */
  readonly hunts: Readonly<Record<BattleFighterId, BattleFighterId>>;
  /** Who, while walking about freely, is on the way to a door, to do what there; none: nobody. */
  readonly errands?: Readonly<Record<BattleFighterId, DoorErrand>>;
  /** Who, while walking about freely, is out to break down what stands in the way of their side, on the way there or at it; none: nobody. */
  readonly battering?: readonly BattleFighterId[];
  /** Rounds begun, all fights of the battle taken together; 0 before the first. */
  readonly round: number;
  /** The side that opened this round; the next one is another's to open. */
  readonly opener: SideId;
  /** The side whose turn it is to activate a fighter. */
  readonly sideToAct: SideId;
  readonly activation: Activation | null;
  /** Fighters that have had their activation this round. */
  readonly spent: readonly BattleFighterId[];
  /** How many enemies each fighter has felled. */
  readonly takedowns: Readonly<Record<BattleFighterId, number>>;
  /** The side that left the field, if one did. */
  readonly retreated: SideId | null;
  /** The injury falling left a fighter, where it is settled already, as in a battle ended by hand. Everybody else's is rolled after the battle. */
  readonly injuries?: Readonly<Record<BattleFighterId, string>>;
  /** The weapons each fighter carries; one with none fights with the rules' bare hands. */
  readonly arms: Readonly<Record<BattleFighterId, readonly Weapon[]>>;
  /** Fighters waiting to be set down by hand: only in saved games, in the course of a battle fought while that was still done. */
  readonly reserve?: readonly BattleFighter[];
}

/** How far whoever acts has walked in their turn. */
export function stepsWalked({ did }: Pick<Activation, "did">): number {
  return did.reduce((sum, deed) => sum + (deed.type === "walk" ? deed.steps : 0), 0);
}

/** The action points that whoever acts has given to blows, calls and loading in their turn. */
export function pointsStruck({ did }: Pick<Activation, "did">): number {
  return did.reduce((sum, deed) => sum + ("points" in deed ? deed.points : 0), 0);
}

/** Whether whoever acts has asked for this trait in their turn already: once is all there is of each. */
export function hasAskedFor({ did }: Pick<Activation, "did">, traitId: string): boolean {
  return did.some((deed) => "trait" in deed && deed.trait === traitId);
}

/** Whether whoever acts has called somebody or loaded a weapon in their turn. */
export function hasCalledOrLoaded({ did }: Pick<Activation, "did">): boolean {
  return did.some(({ type }) => type === "call" || type === "load");
}

/** The turn of whoever acts, once they have done this in it as well. */
export function having(activation: Activation, deed: Deed): Activation {
  return { ...activation, did: [...activation.did, deed] };
}

/** Whether whoever acts has walked since they last struck, or, if they haven't yet, at all. */
export function hasWalkedUp({ did }: Pick<Activation, "did">): boolean {
  return did.slice(did.findLastIndex(({ type }) => type === "strike") + 1).some(({ type }) => type === "walk");
}

export function hasStruck({ did }: Pick<Activation, "did">): boolean {
  return did.some(({ type }) => type === "strike");
}

export function fightersOf({ battle }: Pick<TacticalState, "battle">, sideId: SideId): readonly BattleFighter[] {
  return battle.fighters.filter((fighter) => fighter.sideId === sideId);
}

/** Whether a fighter takes part in the fight: one who stands, and knows of the other side. */
export function isInFight({ unaware }: Pick<TacticalState, "unaware">, fighter: BattleFighter): boolean {
  return isStanding(fighter) && !unaware.includes(fighter.id);
}

/** Whether anybody is left who would keep a side from walking off with what it has. */
export function hasRivals({ phase, battle }: Pick<TacticalState, "phase" | "battle">, sideId: SideId): boolean {
  return phase !== "over" && lastSideStanding(battle) !== sideId;
}

/** Whether there are still two sides to the fight. */
export function isFought(state: Pick<TacticalState, "battle" | "unaware">): boolean {
  return new Set(state.battle.fighters.filter((fighter) => isInFight(state, fighter)).map(({ sideId }) => sideId)).size > 1;
}
