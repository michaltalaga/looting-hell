import type { Spot } from "../space/spot";
import type { Piece } from "./piece";
import type { Size } from "./wholeIn";

/** Where a piece laid over a picture is now. */
export interface LaidAt {
  /** The spot that the middle of its foot stands on; at an edge only how far down it counts. */
  readonly spot: Spot;
  /** How large it is, where that goes by what it is laid over; as large as what is on it otherwise. */
  readonly size?: Size;
  /** The size of the picture, for what is to be whole in it: at an edge it is moved aside as far as that takes. */
  readonly within?: Size;
  /** How far over that it is held, in pixels, to keep clear of something else there. */
  readonly lift?: number;
  /** The edge of the picture that it hangs at. */
  readonly edge?: "left" | "right";
  /** Of two that lie on one another, the one with the larger number is on top. */
  readonly order: number;
}

/** A piece laid over a picture. */
export interface LaidPiece {
  /** How large it is as it is drawn, in pixels. */
  readonly takes: Size;
  /** Has another of its kind there in its place. */
  show(piece: Piece): void;
  /** Has it be there from now on; null while what it belongs to can't be seen. */
  put(at: LaidAt | null): void;
  take(): void;
}

/** A piece that covers a thing in a picture, in the thing's own outline, and lights it up. */
export interface Covering {
  /** Has another of its kind there in its place. */
  show(piece: Piece): void;
  /** Has it cover what lies between these spots, the thing's outermost; none while the thing can't be seen. `light`: how strong its light is, 1 for the usual. `lit`: the spots of what alone lights up, where the mouse is caught by more than that. */
  over(spots: readonly Spot[], light: number, order: number, lit?: readonly Spot[]): void;
  take(): void;
}

/** What lies over a moving picture, such as a scene in 3D: whoever moves the picture says where each piece is now. Whatever draws the interface is a provider of it. */
export interface Layer {
  lay(piece: Piece): LaidPiece;
  /** All that covers something lies under every piece that is laid. */
  cover(piece: Piece): Covering;
  /** Lights up everything that lights up when it is pointed at, or leaves off. */
  lightAll(isLit: boolean): void;
}
