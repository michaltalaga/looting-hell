import type { Unsubscribe } from "../../domain/ports/eventBus";
import type { Box, Spot } from "../space/spot";
import type { HeldKeys, KeyPress } from "./heldKeys";
import type { Layer } from "./layer";
import type { About, Canvas, Held, Piece, PictureSize } from "./piece";
import type { Dragged, MoreUses } from "./steering";

/** What is said of a view as it is made. */
export interface ViewAbout extends About {
  /** What a click on the picture itself does, at this spot of it, beside all that lies over it. */
  readonly press?: (at: Spot, held: Held) => void;
  /** What a press of the other button on it does that isn't a drag, as a drag with it looks round. */
  readonly pressOther?: () => void;
  /** Whether the keyboard may be at the view itself, as a click on it has it. */
  readonly takesKeys?: boolean;
}

/** Which keys a view hears. */
export interface KeysHeard {
  /** Keys that do something for as long as they are down, beside those that move the camera. */
  holdable(): readonly string[];
  /** Any other key was pressed at the view or while nothing on the screen has the keyboard, and Escape wherever that is; true when something was done with it, and then it does nothing else. */
  pressed?(press: KeyPress): boolean;
  /** Whether keys are heard only while the keyboard is at the view, as other things beside it need them. */
  readonly onlyThere?: boolean;
}

/**
 * A part of a screen in which a moving picture is seen, such as a scene in 3D: what an engine draws it on, what lies over it,
 * and what the player does to it by hand. Whatever draws the interface is a provider of it.
 */
export interface View {
  /** The part itself, for a screen to say where it stands. */
  readonly piece: Piece;
  /** What its picture is drawn on. */
  readonly canvas: Canvas;
  /** What lies over the picture. */
  readonly layer: Layer;
  /** How large it is; nothing while it is on no screen. */
  readonly size: PictureSize;
  /** Where in the window it is. */
  readonly box: Box;
  /** Where on the picture the mouse rests, with nothing pressed; null while it is elsewhere, or drags. */
  readonly pointedAt: Spot | null;
  /** Calls whenever it has come to another size, its first one among them. */
  listen(resized: () => void): Unsubscribe;
  /** Has its look go by something that holds there or doesn't. */
  mark(name: string, holds: boolean): void;
  /** Says how far it is, such as `ready`, for a program that goes through the screens. */
  sayState(state: string): void;
  /** Hides the picture behind these words; null has it seen again. */
  hideBehind(words: string | null): void;
  /** Has the mouse and fingers over it, over what lies on it too, move whoever looks. */
  steer(dragged: Dragged, more?: MoreUses): Unsubscribe;
  /** Has the keys held down for the view told to `keys`, and those pressed as `heard` says. */
  hearKeys(keys: HeldKeys, heard: KeysHeard): Unsubscribe;
  /** Gives it the keyboard. */
  focus(): void;
  /** Takes it off its screen for good. */
  remove(): void;
}

/** Makes a view, for a screen to show. */
export type ViewMaker = (about: ViewAbout) => View;
