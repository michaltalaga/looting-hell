import type { Steps } from "../figures/bitByBit";
import type { Body } from "../figures/body";
import type { HeldModel, HeldPiece } from "../figures/heldModel";
import type { Colour } from "../space/colour";
import type { Matrix } from "../space/matrix";

/** A body to be made ready: the address of its model, and the clips wanted of it. */
export interface BodyAsked {
  readonly model: string;
  readonly clips: ReadonlySet<string>;
  /** A model with the same bones whose clips it takes where it lacks them. What those don't move stays as its own clip `after` starts, such as fingers closed round what it holds, and what it holds in them. */
  readonly lent: { readonly model: string; readonly after: string } | null;
  /** Rows a second for the clips that need more than others. */
  readonly rates: ReadonlyMap<string, number>;
  /** The parts of the model that don't say how thick the body is, such as a peg in place of a leg it still has. */
  readonly leftOut: ReadonlySet<string>;
  /** How many rows to leave free after the clips, for poses worked out while the game runs, such as one between two clips. */
  readonly spare: number;
  /** Only how each clip begins, for a body that never moves, such as one that has its picture taken: a small part of the work. */
  readonly still: boolean;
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
