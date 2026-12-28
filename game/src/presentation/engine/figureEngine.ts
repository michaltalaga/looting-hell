import type { Steps } from "../figures/bitByBit";
import type { Body } from "../figures/body";
import type { HeldModel, HeldPiece } from "../figures/heldModel";
import type { MovesAsked } from "../figures/moves/recordedMove";
import type { Colour } from "../space/colour";
import type { Matrix } from "../space/matrix";

/** A body to be made ready: the address of its model, and the clips wanted of it. */
export interface BodyAsked extends MovesAsked {
  /** How many rows to leave free after the clips, for poses worked out while the game runs, such as one between two clips. */
  readonly spare: number;
}

/** The faces of something made while the game runs: corners and the way each looks, three numbers each, and three corners to a face. */
export interface Surface {
  readonly corners: readonly number[];
  readonly normals: readonly number[];
  readonly faces: readonly number[];
}

/** What such a thing is made of: its colour as light, and how rough it is, from 0 to 1; how much of a metal it is, and the light of its own, none unless said. */
export interface Stuff {
  readonly colour: Colour;
  readonly rough: number;
  readonly metal?: number;
  readonly glow?: Colour;
}

/** The spot of shadow under each figure, this wide in metres. */
export interface FootSpot {
  readonly wide: number;
  draw(at: Matrix): void;
}

/** What draws figures and what they hold, whichever 3D engine that is: it reads their models, and draws what it is told in each picture, between `begin` and `finish`. */
export interface FigureEngine {
  /** Reads a body's model; its moves are then made ready step by step, as that takes a while. */
  bodyOf(asked: BodyAsked): Promise<Steps<Body>>;
  /** Something held, by the address of its model. */
  heldOf(model: string): Promise<HeldModel>;
  /** Something held that has no model, such as a strap, made for one figure alone. */
  made(name: string, surface: Surface, of: Stuff): HeldPiece;
  /** Null where figures' shadows fall by themselves. */
  readonly footSpot: FootSpot | null;
  begin(): void;
  finish(): void;
  dispose(): void;
}
