import type { Unsubscribe } from "../../domain/ports/eventBus";
import type { Spot } from "../space/spot";

/** What the mouse or fingers over a 3D view of the game ask for, the camp's and a battle's alike, and as most strategy games have it: a drag, to move; a wheel or a pinch, to go nearer or further; a wheel with Ctrl held, to rise or come down where a view has a use for that; a drag with another button, or two fingers turned, to look round. A wheel turned sideways moves as a drag does. Every place is one in the window, in pixels. */
export interface Dragged {
  /** The pointer moved this many pixels from a place, the ground under it with it. */
  drag(right: number, down: number, from: Spot): void;
  /** Goes this many notches of a wheel nearer, or further where less than 0, to what is seen at a place. */
  nearer(notches: number, to: Spot): void;
  /** Turns to look at the same thing from the side: this far to the right, and this much further down, in radians. */
  look(turn: number, tilt: number): void;
}

/** A box drawn on the view with Shift held and the main button down, where the view has one. */
export interface Boxing {
  /** Whether a drag that starts now draws a box, instead of moving the view. */
  begins(): boolean;
  /** The box reaches from where it was begun to here, told anew with each move. */
  draw(from: Spot, to: Spot): void;
  /** The button was let go here. */
  end(from: Spot, to: Spot): void;
  /** Nothing comes of the box: the pointer was taken away. */
  giveUp(): void;
}

/** What the wheel does with Ctrl held: it raises the view or lets it down, by floors or freely. */
export interface Rising {
  /** Whether it does now; where not, the wheel goes nearer with Ctrl held too. */
  begins(): boolean;
  /** Goes this many notches of a wheel up, or down for less than 0. */
  rise(notches: number): void;
}

/** What else than moving about a view has the mouse do. */
export interface MoreUses {
  readonly boxing?: Boxing;
  readonly rising?: Rising;
}

/** Something on the screen over which the player moves whoever looks: a view, or what a screen lays over one. */
export interface SteeredOver {
  /** Has the mouse and fingers over it, over what lies on it too, move whoever looks. */
  steer(dragged: Dragged, more?: MoreUses): Unsubscribe;
}
