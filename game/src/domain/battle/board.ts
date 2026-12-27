import type { Cover, Mood, PropDefinition, PropFooting, PropHouse, Soil, WallPart } from "../model/battlefield";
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

/** Names one door of a board. */
export type DoorId = string;

/** The part of a house's walls something is. A door has a name, as it is opened and closed. */
export type HouseWall = { readonly kind: "wall" | "window" } | { readonly kind: "door"; readonly id: DoorId };

/** What a piece of scenery, or a part of one, means to the rules: the ground it takes, and how it blocks. */
export interface Obstacle {
  /** All the ground under it, a tree's crown too. */
  readonly footprint: Footprint;
  /** The ground it stands on, where nobody can walk, or null where fighters walk through it, as through grass. */
  readonly footing: Footprint | null;
  readonly height: number;
  readonly cover: Cover;
  /** Which part of a house's walls it is, where it is one: its front is the outer side. */
  readonly wall?: HouseWall;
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
  /** What the pieces mean to the rules, in their order: each is one, but a house one for every part of its walls. */
  readonly obstacles: readonly Obstacle[];
  /** The ground inside each house fighters go into. */
  readonly floors: readonly Footprint[];
  /** Where each side sets up, in side order. */
  readonly deployment: readonly Area[];
}

/** What a prop standing here means to the rules. `piece`, its place among the board's pieces, names its doors. */
export function obstaclesOf(prop: PropDefinition, at: Point, turn: number, piece: number): readonly Obstacle[] {
  const { size: { width, depth, height }, footing, house, cover, blocksMovement } = prop;
  if (!house) return [{ footprint: groundOf(prop, at, turn), footing: blocksMovement ? groundUnder(footing ?? { width, depth, right: 0, front: 0 }, { at, turn }) : null, height, cover }];
  return house.walls.map((part, index): Obstacle => {
    const footprint = groundUnder(part, { at, turn });
    // Whoever comes to a door walks through it.
    return part.kind === "door" ? { footprint, footing: null, height, cover, wall: { kind: "door", id: `${piece}-${index}` } } : { footprint, footing: footprint, height, cover, wall: { kind: part.kind } };
  });
}

/** The ground inside a house standing here, out to the middle of its walls, which lie as far to one side of its middle as to the other. */
export function floorOf({ walls }: PropHouse, { at, turn }: Pick<Footprint, "at" | "turn">): Footprint {
  const furthest = (offs: readonly number[]) => Math.max(...offs.map(Math.abs));
  return { at, turn, width: 2 * furthest(walls.map(({ right }) => right)), depth: 2 * furthest(walls.map(({ front }) => front)) };
}

/** All the ground a prop standing here covers. */
export function groundOf({ size }: PropDefinition, at: Point, turn: number): Footprint {
  return { at, width: size.width, depth: size.depth, turn };
}

/** The ground one part of a prop stands on. Seen from its front, a thing's right is toward its -X. */
function groundUnder({ width, depth, right, front, turn: by = 0 }: PropFooting & Partial<Pick<WallPart, "turn">>, { at, turn }: Pick<Footprint, "at" | "turn">): Footprint {
  return { at: spotOf({ at, turn }, -right, front), width, depth, turn: turn + by };
}
