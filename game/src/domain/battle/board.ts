import type { Cover, Mood, PropDefinition, Soil } from "../model/battlefield";
import type { Footprint } from "./footprint";
import { spotOf } from "./footprint";
import type { Area, Point } from "./point";

/** A prop standing on the board. */
export interface SceneryPiece {
  readonly propId: string;
  /** The centre of its footprint. */
  readonly at: Point;
  /** Which way it is turned, in degrees clockwise seen from above: 0 faces +Z. */
  readonly turn: number;
}

/** What a piece of scenery means to the rules: the ground it takes, and how it blocks. */
export interface Obstacle {
  /** All the ground under it, a tree's crown too. */
  readonly footprint: Footprint;
  /** The ground it stands on, where nobody can walk, or null where fighters walk through it, as through grass. */
  readonly footing: Footprint | null;
  readonly height: number;
  readonly cover: Cover;
}

/** A patch of ground of another kind, such as a road. The view decides how each kind looks. */
export interface Surface {
  readonly kind: string;
  readonly area: Area;
}

/**
 * A battlefield made from a terrain type: what is drawn, and its plain geometric twin that the
 * rules read (never the 3D meshes).
 */
export interface Board {
  readonly terrainId: string;
  readonly width: number;
  readonly depth: number;
  readonly soil: Soil;
  readonly ground: string;
  readonly mood: Mood;
  readonly surfaces: readonly Surface[];
  readonly pieces: readonly SceneryPiece[];
  /** What each piece means to the rules, in the same order as the pieces. */
  readonly obstacles: readonly Obstacle[];
  /** Where each side sets up, in side order. */
  readonly deployment: readonly Area[];
}

/** What a prop standing here means to the rules. */
export function obstacleOf({ size, footing, cover, blocksMovement }: PropDefinition, at: Point, turn: number): Obstacle {
  const { width, depth, right, front } = footing ?? { ...size, right: 0, front: 0 };
  // Seen from its front, a thing's right is toward its -X.
  const stands: Footprint = { at: spotOf({ at, turn }, -right, front), width, depth, turn };
  return { footprint: { at, width: size.width, depth: size.depth, turn }, footing: blocksMovement ? stands : null, height: size.height, cover };
}
