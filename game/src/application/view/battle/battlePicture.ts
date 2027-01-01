import type { Point } from "../../../domain/battle/point";
import type { FighterLook } from "../../../domain/model/look";
import type { Missile } from "../../../domain/model/missile";
import type { BoardPicture, PieceShown } from "./boardPicture";
import type { BoardIntent } from "./tacticalIntent";
import type { BattlePhase, TacticalAction } from "./tacticalViewModel";

/** What a fighter is doing this moment. Whatever draws it picks its move from it. One who is reading has a paper in hand, and one who reads along looks at it over their shoulder. */
export type Activity = "idle" | "reading" | "readingAlong" | "walking" | "running" | "striking" | "reeling" | "down";

/** A blow a fighter strikes. Its moments are on the battle's clock, in seconds: whatever draws it fits its moves to them. */
export interface BlowShown {
  readonly targetId: string;
  readonly swungAt: number;
  /** When the fighter's own part of it is done: the weapon lands, or what it shoots leaves. */
  readonly letsGoAt: number;
  /** When it reaches its target. */
  readonly landsAt: number;
  /** When the fighter is done with it. */
  readonly endsAt: number;
  /** What is shot, where the weapon shoots. */
  readonly missile: Missile | null;
}

/** What a fighter carries for all to see, by the props these are drawn as; null for nothing. */
export interface LoadShown {
  /** The pack on their back, once there is something in it. */
  readonly pack: string | null;
  readonly onBack: string | null;
  readonly inArms: string | null;
}

/** What says how a fighter looks, whatever it is drawn as. */
export interface GuiseShown {
  readonly warbandTypeId: string;
  readonly recruitId: string;
  /** The dressed figure its kind is drawn as, by its id; null: it is put together as its look says. */
  readonly figure: string | null;
  readonly look: FighterLook | null;
  /** The injuries it has for good, by id, which show on it. */
  readonly lastingInjuries: readonly string[];
}

/** Something wrong with a fighter in a fight, such as "Stunned", and what comes of it, in a sentence. */
export interface AilShown {
  /** Which it is, for its looks to go by. */
  readonly kind: "stunned" | "bleeding" | "lamed" | "numb" | "unloaded";
  readonly name: string;
  readonly tells: string;
  /** Whether it is to be seen at once, without pointing at whoever has it. */
  readonly isPlain: boolean;
}

/** Whose somebody is, as the player sees it. */
export type SideShown = "own" | "enemy";

/** A fighter as it is drawn. It stays the very same one until something about it changes. */
export interface FighterShown {
  readonly id: string;
  readonly name: string;
  readonly side: SideShown;
  readonly at: Point;
  /** The direction it faces, not necessarily of length one: while it strikes, the way to its target and how far that is. */
  readonly facing: Point;
  readonly wounds: number;
  readonly woundsLeft: number;
  readonly activity: Activity;
  /** The blow it is striking, from its swing until it has followed through; null while it does anything else. */
  readonly blow: BlowShown | null;
  /** What is wrong with it just now. */
  readonly ails: readonly AilShown[];
  /** Whether what it shoots with has yet to be loaded again: it is seen to do so once it hasn't. */
  readonly isUnloaded: boolean;
  readonly guise: GuiseShown;
  readonly load: LoadShown;
  /** Whether it may ever have both arms full in this battle, so that whatever draws it has the moves for that at hand. */
  readonly mayFillArms: boolean;
}

export function isStanding({ activity }: Pick<FighterShown, "activity">): boolean {
  return activity !== "down";
}

/** Something that lies on the board to be taken up, by the prop it is drawn as. */
export interface ThingShown {
  readonly propId: string;
  /** Where it is taken up from. */
  readonly at: Point;
  /** What stands beside that and has it on it, such as a bed; nothing: it lies right there. */
  readonly on?: PieceShown;
}

/** What stands in the way of the player's side and is to be broken down, or has been. */
export interface BarrierShown {
  /** The props it is drawn as: all of those on the board are one of it. */
  readonly propIds: readonly string[];
  /** The small door in it, by the prop it is drawn as, which opens outwards, and whether it is open now; null where there is none. */
  readonly door: { readonly propId: string; readonly isOpen: boolean } | null;
  /** The share of it that still holds: with none left it has given way. */
  readonly left: number;
  /** Where whoever struck it last stood, which it gives way from; null while nobody has. */
  readonly struckFrom: Point | null;
}

/** A word over a spot of the board where something is for the player's side: what or whom they have come for, the way out with it, or anything else worth taking. */
export interface BoardSign {
  readonly id: string;
  readonly at: Point;
  readonly name: string;
  /** What a click on it is a click on. */
  readonly on: BoardIntent;
  /** What it comes to in the funds, for a thing to be sold, such as "120 gold". */
  readonly worth?: string;
  /** For what is to be broken down: the share of it that still holds. */
  readonly left?: number;
}

/** The field of a battle at one moment, as the player may see it: all that is drawn on the board. Nothing in it tells of an enemy out of sight, or of a thing nobody has found. */
export interface FieldPicture {
  readonly board: BoardPicture;
  /** The doors of its houses that stand open, by id. */
  readonly openDoors: readonly string[];
  /** Seconds of battle played so far. */
  readonly clock: number;
  readonly fighters: readonly FighterShown[];
  /** Those of them who lie there, in the order they fell. */
  readonly fallen: readonly FighterShown[];
  /** What lies about to be taken up. */
  readonly things: readonly ThingShown[];
  /** What is to be broken down there; null for nothing. */
  readonly barrier: BarrierShown | null;
  /** Those whose move it is: who acts now, or goes where the player points next. */
  readonly active: ReadonlySet<string>;
  /** Those of whom nothing more is asked now, such as whoever has acted this round already. */
  readonly atRest: ReadonlySet<string>;
  /** Where those who are on the way are bound, or are to go once their turn comes. */
  readonly bound: readonly Point[];
  /** Where enemies were last seen who are out of sight now. */
  readonly lastSeen: readonly Point[];
}

/** A board with nobody on it. */
export const emptyField = (board: BoardPicture): FieldPicture => ({ board, openDoors: [], clock: 0, fighters: [], fallen: [], things: [], barrier: null, active: new Set(), atRest: new Set(), bound: [], lastSeen: [] });

/** The action points of whoever the player gives orders to in a fight: what is left of them, and how many a whole turn has. */
export interface TurnShown {
  readonly fighterId: string;
  readonly left: number;
  readonly whole: number;
}

/** Something that whoever the player gives orders to does only when told to: a blow of their own in place of a plain one, a call, or loading what they have shot with. Offered over their head. */
export interface AskShown extends TacticalAction {
  readonly fighterId: string;
  /** What a click on it takes, such as "4 points"; null for what takes nothing, or only once an enemy is struck so. */
  readonly cost: string | null;
  /** What it does and takes, in a sentence or two. */
  readonly tells: string;
  /** Whether their next blow is to be this one. */
  readonly isAsked: boolean;
}

/** A battle at one moment, as the player may see it: its field, and what is said over it and asked of the player there. */
export interface BattlePicture extends FieldPicture {
  readonly phase: BattlePhase;
  /** Whether time stands still until the player has it go on. */
  readonly isPaused: boolean;
  readonly signs: readonly BoardSign[];
  /** Those the player's orders go to while they walk about freely. */
  readonly picked: ReadonlySet<string>;
  /** The turn of whoever the player gives orders to in a fight; null while there is nobody. */
  readonly turn: TurnShown | null;
  /** What else they can be told to do, and whoever is picked alone while nobody fights. */
  readonly asks: readonly AskShown[];
  /** Those to look at now. */
  readonly lookedAt: ReadonlySet<string>;
  /** Those whose floor of a house is to be seen. */
  readonly followed: ReadonlySet<string>;
}
