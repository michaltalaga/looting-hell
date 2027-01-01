import type { Point } from "../../../domain/battle/point";
import type { Unsubscribe } from "../../../domain/ports/eventBus";
import type { BattlePicture, FighterShown } from "./battlePicture";
import type { BoardHighlights } from "./boardHighlights";
import type { BoardIntent, TacticalIntent } from "./tacticalIntent";

/** An enemy the player may strike now, with what is said of that over them. */
export interface AimShown {
  readonly fighterId: string;
  /** The chance to hit, such as "67%". */
  readonly chance: string;
  /** What it costs, such as "3 points"; null for a blow that is free. */
  readonly cost: string | null;
  /** All there is to know of the strike, in a line. */
  readonly details: string;
  /** Whom of those in sight it would strike as well, such as "Also hits Old Trui"; null: nobody. */
  readonly also: string | null;
}

/** What comes of where the player points without clicking. */
export interface PointedAt {
  readonly highlights: BoardHighlights;
  readonly aims: readonly AimShown[];
  /** Whoever in sight stands there, friend or enemy. */
  readonly fighter: FighterShown | null;
  /** How many action points a click there takes of whoever acts; none where it takes none. */
  readonly spends: number;
  /** Why the enemy there can't be attacked by whoever acts, such as "Out of reach"; null for one who can, and for anybody else. */
  readonly refused: string | null;
  /** What lies there to be taken, by the id of its sign. */
  readonly findId: string | null;
  /** Whether it is a thing the player's fighters can do something with, such as a door. */
  readonly isThing: boolean;
  /** Whether it is what stands in their way, and a click has them break it down. */
  readonly isBarrier: boolean;
}

/** Everybody and everything that may come into sight in a battle, enemies nobody has seen yet too: only for whatever draws them to be ready, never to be shown. */
export interface BattleCast {
  /** Everybody, as they are now and as they may be seen to carry things later. */
  readonly fighters: readonly FighterShown[];
  /** The props of all that may lie about to be taken up, one for each thing. */
  readonly things: readonly string[];
}

/** Something that happens in a battle and is shown as it does. */
export type BattleMoment =
  | { readonly type: "fightBegan" }
  /** Somebody who keeps watch has noticed the band and comes up, as if to fight; then has its permit in hand and reads it; and lets the band pass, as it is in order. */
  | { readonly type: "permitAsked" | "permitHanded" | "permitAccepted" }
  /** Nobody who knows of the player's fighters is left standing, and they walk about freely again; `isFieldClear`: nobody of the enemy is left at all. */
  | { readonly type: "fightEnded"; readonly isFieldClear: boolean }
  /** A blow has reached whoever it was struck at: with this many wounds, none where it missed. */
  | { readonly type: "blowLanded"; readonly attackerId: string; readonly defenderId: string; readonly wounds: number; readonly isCritical: boolean }
  /** What a blow left behind wounds a fighter: a cut that bleeds, or being knocked into something, which one feels (`crashes`). `byId`: whose blow that was. */
  | { readonly type: "hurt"; readonly fighterId: string; readonly byId: string; readonly wounds: number; readonly crashes: boolean }
  /** A fighter fell here. */
  | { readonly type: "fighterDown"; readonly fighterId: string; readonly at: Point }
  /** Somebody got away here with what they had come for. */
  | { readonly type: "gotAway"; readonly at: Point }
  /** What stood in the way has given way to whoever struck it from here. */
  | { readonly type: "gaveWay"; readonly at: Point }
  | { readonly type: "retreated" }
  | { readonly type: "battleWon" }
  /** The battle is back at an earlier moment. */
  | { readonly type: "wentBack" };

/**
 * A battle for whatever shows it, frame by frame, and what it is told of the player's doings on the board. What the
 * battle says in words and offers in buttons comes by itself, as a model for the `TacticalView`.
 */
export interface BattleToShow {
  /** The battle as it is now. */
  readonly picture: BattlePicture;
  readonly cast: BattleCast;
  /** Has the battle go on for the time since the last frame. */
  goOn(seconds: number): void;
  /** What comes of the player pointing at this, or at nothing, without clicking. */
  pointAt(considered: BoardIntent | null): PointedAt;
  /** Shows which cells can be walked on and which are closed, until told to stop. */
  lookOverGround(looking: boolean): void;
  handle(intent: TacticalIntent): void;
  /** Tells of what happens in it from now on, until unsubscribed. */
  listen(listener: (moment: BattleMoment) => void): Unsubscribe;
}
