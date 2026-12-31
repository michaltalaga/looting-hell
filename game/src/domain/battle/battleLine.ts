import type { Step } from "../steps";
import type { SideId } from "./battleState";
import type { TacticalEvent } from "./tacticalEvents";
import type { TacticalRefusal } from "./tacticalRefusal";

/** What a battle's log begins with: which battle it is, and nothing of who plays it. */
export interface LoggedBattle {
  /** When it began, in milliseconds since 1970. */
  readonly startedAt: number;
  /** The release of the game it was fought in, such as v0.1.9; null when that isn't known. */
  readonly release: string | null;
  /** The saved game it was fought in, by id: a random one, which leads nowhere once that game is deleted. */
  readonly gameId: string;
  /** Which battle of that game it is, counted from one: the same again where one that was broken off is begun anew. */
  readonly number: number;
  /** The name of the mission; null where there is none. */
  readonly mission: string | null;
  /** The player's side. */
  readonly sideId: SideId;
  /** How fighters get about in it, by the choice's id. */
  readonly movement: string;
  /** Whether an admin fought it, who may have ended it as they liked. */
  readonly byAdmin: boolean;
  /** How large the game's window was, in pixels. */
  readonly window: { readonly width: number; readonly height: number };
}

/** One line of a battle's log. `at`: how many milliseconds after the battle began, by the player's clock and not the battle's, which stands still while they think. */
export type BattleLine =
  | { readonly battle: LoggedBattle }
  /** What one command, or the time gone by, made happen, and where the dice stood after it. */
  | { readonly at: number; readonly step: Step<TacticalEvent> & { readonly dice: number } }
  /** The player asked for something that can't be done. */
  | { readonly at: number; readonly refused: TacticalRefusal };
