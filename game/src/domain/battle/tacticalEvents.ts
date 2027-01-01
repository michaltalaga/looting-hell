import type { WentBack } from "../steps";
import type { BattleFighterId, SideId } from "./battleState";
import type { Ailment } from "./ailments";
import type { DoorId } from "./board";
import type { Point } from "./point";
import type { TacticalRefusal } from "./tacticalRefusal";
import type { DoorErrand, TacticalState } from "./tacticalState";

/** What a strike came to. */
export type StrikeResult = "missed" | "wounded";

/** Where somebody stands, and which way they face. */
export interface Place {
  readonly fighterId: BattleFighterId;
  readonly at: Point;
  readonly facing: Point;
}

/** The way somebody walks: the spots they come through, the last the one they stop on; none where they are there already. */
export interface Way {
  readonly fighterId: BattleFighterId;
  readonly route: readonly Point[];
}

/** Where somebody's walk ended before its time, and how many of its steps they didn't take. */
export interface Stop extends Place {
  readonly steps: number;
}

/** A thing that lies on this cell now. */
export interface Laid {
  readonly findId: string;
  readonly at: Point;
}

/** Why a fight begins: one who kept watch noticed somebody, or somebody attacked one who knew nothing of them. */
export type FightCause = { readonly type: "noticed" | "attacked"; readonly by: BattleFighterId; readonly whom: BattleFighterId };

/**
 * What happens in a turn-based battle, one fact at a time. An event holds what came of the rules and the dice, so events
 * alone make the battle's state (`applyTacticalEvent`): a battle can be gone back in, and told again long after it.
 * The view, sound and the statistics listen.
 */
export type TacticalFact =
  /** A battle's chronicle opens with it as it stood, before anyone moved. */
  | { readonly type: "battleOpened"; readonly battle: TacticalState }
  // These two are only in saved games: until 27 December 2026 the player set their fighters down by hand, and then began the battle.
  | { readonly type: "deployed"; readonly fighterId: BattleFighterId; readonly at: Point }
  | { readonly type: "battleStarted" }
  /** While the side walked about freely, these set out, to attack this enemy, to see to this door, to break down what stands in their way, or only to get somewhere. */
  | { readonly type: "sent"; readonly ways: readonly Way[]; readonly targetId: BattleFighterId | null; readonly errand?: DoorErrand; readonly toBatter?: boolean }
  /** While the side walked about freely, these of the enemy came in its sight, the first of their group, this one of its own the nearest to see them: those on their way stop, each on a cell near where they are. */
  | { readonly type: "sighted"; readonly by: BattleFighterId; readonly whom: readonly BattleFighterId[]; readonly ways: readonly Way[] }
  /** While the side walked about freely, one who goes by its permit noticed somebody: these come up to have it shown to them, and whoever was on their way stops. */
  | { readonly type: "permitAsked"; readonly cause: FightCause; readonly who: readonly BattleFighterId[]; readonly ways: readonly Way[] }
  /** This one has it in their hands now, from that one, and they read it. */
  | { readonly type: "permitHanded"; readonly by: BattleFighterId; readonly to: BattleFighterId }
  /** It is in order: these let the side pass from now on, and step aside. */
  | { readonly type: "permitAccepted"; readonly by: BattleFighterId; readonly who: readonly BattleFighterId[]; readonly ways: readonly Way[] }
  /** Those still on their way had come this far: noted before anything that the way itself doesn't lead to. */
  | { readonly type: "cameThisFar"; readonly places: readonly Place[] }
  /** The two sides meet: these know of it from now on, and everybody takes these cells. */
  | { readonly type: "fightBegan"; readonly cause: FightCause; readonly aware: readonly BattleFighterId[]; readonly places: readonly Place[] }
  /** Others who kept watch noticed the fight's intruders and join in. */
  | { readonly type: "joinedFight"; readonly cause: FightCause; readonly aware: readonly BattleFighterId[] }
  /** This blow was heard by others who kept watch, the nearest of them this one: these go to see what it was. */
  | { readonly type: "heard"; readonly by: BattleFighterId; readonly whom: BattleFighterId; readonly who: readonly BattleFighterId[]; readonly from: Point }
  /** These heard it too but stay where they are, and look to where it came from. */
  | { readonly type: "lookedUp"; readonly who: readonly BattleFighterId[]; readonly from: Point }
  /** Those who came to see what they had heard found nobody there. */
  | { readonly type: "foundNobody"; readonly who: readonly BattleFighterId[] }
  /** Nobody who knows of the first side is left standing: it walks about freely again, even with nobody of the other left at all. */
  | { readonly type: "fightEnded" }
  /** A round begins, this side the first to act in it. */
  | { readonly type: "roundStarted"; readonly round: number; readonly sideId: SideId }
  /** This fighter acts; or strikes a free blow, which is nobody's turn, at one who knew nothing of them. */
  | { readonly type: "activated"; readonly fighterId: BattleFighterId; readonly isFree?: boolean }
  /** This fighter doesn't act after all: they had done nothing yet, and nobody acts in their place. */
  | { readonly type: "deactivated"; readonly fighterId: BattleFighterId }
  /** A fighter set out through these cells, the last the one it stops on. */
  | { readonly type: "walked"; readonly fighterId: BattleFighterId; readonly steps: number; readonly route: readonly Point[] }
  /** Somebody came next to an enemy they hadn't seen, which ended their walk there and then; whoever else of their side was on the way stops too. */
  | { readonly type: "stoppedShort"; readonly by: BattleFighterId; readonly stops: readonly Stop[] }
  /** Somebody opened a door, or closed it: turned to it this way, or only on their way through. */
  | { readonly type: "doorOpened" | "doorClosed"; readonly doorId: DoorId; readonly by: BattleFighterId; readonly facing?: Point }
  /** This one's blow at what stands in the way of their side has landed, and did it so much harm. */
  | { readonly type: "battered"; readonly fighterId: BattleFighterId; readonly weaponId: string; readonly harm: number }
  /** One of those behind it comes out of the small door in it, from here to this cell. */
  | { readonly type: "cameOut"; readonly fighterId: BattleFighterId; readonly from: Point; readonly at: Point }
  /** This one's was the blow it gave way to. */
  | { readonly type: "brokenDown"; readonly fighterId: BattleFighterId }
  /** Somebody who came for the prize has it on their back now. */
  | { readonly type: "prizeTaken"; readonly fighterId: BattleFighterId }
  /** Whoever had the prize has fallen, and it lies on this cell now. */
  | { readonly type: "prizeDropped"; readonly fighterId: BattleFighterId; readonly at: Point }
  /** Somebody has seen these things lie there, which their side knew nothing of. */
  | { readonly type: "findsSeen"; readonly by: BattleFighterId; readonly findIds: readonly string[] }
  /** Somebody has taken up one of the things that lay about. */
  | { readonly type: "findTaken"; readonly findId: string; readonly fighterId: BattleFighterId }
  /** Somebody has put these down, or let go of them as they fell: each lies on a cell of its own now. */
  | { readonly type: "findsDropped"; readonly fighterId: BattleFighterId; readonly laid: readonly Laid[] }
  /** Whoever has the prize got out with it. */
  | { readonly type: "prizeCarriedOut"; readonly fighterId: BattleFighterId }
  /** The battle is over, and this is what those who came for it bring home: these things, and what they had come for or not. */
  | { readonly type: "broughtHome"; readonly findIds: readonly string[]; readonly withPrize: boolean }
  // A strike began, for this many action points; saved before 30 December 2026, it says none, as there were none. What it came to is announced as `struck` once its blow lands.
  // `trait` is the one asked for, by id; `empties`: the weapon has to be loaded again after it.
  | { readonly type: "swung"; readonly attackerId: BattleFighterId; readonly defenderId: BattleFighterId; readonly weaponId: string; readonly points?: number; readonly trait?: string; readonly empties?: boolean }
  | { readonly type: "struck"; readonly attackerId: BattleFighterId; readonly defenderId: BattleFighterId; readonly weaponId: string; readonly result: StrikeResult; readonly wounds: number }
  /** The dice of a strike. Since 30 December 2026 it is one attack, which hits or not, and none is critical; those saved before had several. */
  | {
    readonly type: "strikeRolled";
    readonly attackerId: BattleFighterId;
    readonly defenderId: BattleFighterId;
    readonly weaponName: string;
    /** The name of the trait asked for, where it was no plain blow. */
    readonly traitName?: string;
    readonly attacks: number;
    readonly hits: number;
    readonly criticals: number;
    readonly wounds: number;
  }
  /** A blow left this one with something that lasts. */
  | { readonly type: "ailed"; readonly fighterId: BattleFighterId; readonly ailment: Ailment }
  /** This one lost wounds to no blow, but to what one of this fighter's did: they bled, or were sent into something, or somebody. */
  | { readonly type: "hurt"; readonly fighterId: BattleFighterId; readonly by: BattleFighterId; readonly wounds: number; readonly how: "bleeding" | "crashed" }
  /** A blow sent this one back to here, and into this other one, if into anybody; null: into something that stands there. */
  | { readonly type: "knockedBack"; readonly fighterId: BattleFighterId; readonly by: BattleFighterId; readonly to: Point; readonly into?: BattleFighterId | null }
  /** This one has loaded a weapon again: told to in their turn, for so many action points, or, where none are said, with what they left of it. */
  | { readonly type: "loaded"; readonly fighterId: BattleFighterId; readonly weaponId: string; readonly points?: number }
  /** This one called with a weapon, as by ringing a bell, for so many action points in a fight. */
  | { readonly type: "called"; readonly fighterId: BattleFighterId; readonly weaponId: string; readonly trait: string; readonly points?: number }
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

/** What the player is told of as it happens. */
export type BattleNews = Extract<TacticalFact, { type: "strikeRolled" | "hurt" | "called" | "sighted" | "permitAsked" | "permitAccepted" | "fightBegan" | "joinedFight" | "prizeTaken" | "prizeDropped" | "findsSeen" | "findTaken" | "findsDropped" | "cameOut" | "brokenDown" }>;

/** What else came of a blow as it landed, besides its wounds: what it left somebody with, and whom running into something hurt. */
export type BlowsAftermath = Extract<TacticalFact, { type: "ailed" | "hurt" }>;

/** Everything a turn-based battle announces: its facts, and the commands it turned down. */
export type TacticalSessionEvent = TacticalEvent | { readonly type: "tacticalRefused"; readonly refusal: TacticalRefusal };
