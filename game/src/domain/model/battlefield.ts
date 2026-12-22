/**
 * The content battlefields are made from: props (houses, trees, lamps) and terrain types that say
 * which props a board holds and how they are laid out. Both are data, edited in the content editor.
 */

export type PropKind = "building" | "furniture" | "light" | "tree" | "rock" | "wall" | "other";

/** How much a prop hides a fighter behind it. */
export type Cover = "none" | "light" | "heavy";

export interface PropSize {
  readonly width: number;
  readonly depth: number;
  readonly height: number;
}

/** A piece of scenery. Its model's origin is the bottom centre of its footprint, +Z its front. */
export interface PropDefinition {
  readonly id: string;
  readonly name: string;
  readonly kind: PropKind;
  /** The footprint (width across, depth front to back) and height, in metres. */
  readonly size: PropSize;
  readonly cover: Cover;
  readonly blocksMovement: boolean;
  /** The colour a light prop glows with, or null. */
  readonly glow: string | null;
  /** Which stand-in shape to draw until the prop has a model. */
  readonly shape: string;
}

/** How a board looks: the sky, the fog, and how dark it is (0 bright day, 100 black). */
export interface Mood {
  readonly sky: string;
  readonly fog: string;
  readonly darkness: number;
}

export interface CountRange {
  readonly min: number;
  readonly max: number;
}

/** One kind of prop a terrain holds: how many, and how they are placed (a placement's name). */
export interface PropRule {
  readonly prop: string;
  readonly count: CountRange;
  readonly place: string;
}

/** What the ground of a battlefield mostly is. */
export type Soil = "grass" | "earth" | "rock";

/** A kind of battlefield, such as a street with houses or a cave. */
export interface TerrainType {
  readonly id: string;
  readonly name: string;
  /** The board's overall shape: a layout's name, such as a street down the middle. */
  readonly layout: string;
  readonly size: { readonly width: number; readonly depth: number };
  readonly soil: Soil;
  readonly ground: string;
  readonly mood: Mood;
  readonly props: readonly PropRule[];
}

export interface BattlefieldContent {
  readonly terrains: readonly TerrainType[];
  readonly props: readonly PropDefinition[];
}
