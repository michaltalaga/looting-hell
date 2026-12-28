import type { Spot } from "../space/spot";

/** What the mouse or fingers over a 3D view of the game ask for, the camp's and a battle's alike, and as most strategy games have it: a drag, to move; a wheel or a pinch, to go nearer or further, or a wheel with Ctrl held where the wheel alone climbs from floor to floor; a drag with another button, or two fingers turned, to look round. A wheel turned sideways moves as a drag does. Every place is one in the window, in pixels. */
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

/** Floors that the wheel climbs between, where the view has them. */
export interface Climbing {
  /** Whether the wheel alone climbs now, so that it goes nearer only with Ctrl held. */
  begins(): boolean;
  /** Goes a floor up, or down for less than 0. */
  climb(way: 1 | -1): void;
}

/** What else than moving about a view has the mouse do. */
export interface MoreUses {
  readonly boxing?: Boxing;
  readonly climbing?: Climbing;
}
