import type { Cover, PropDefinition, PropFooting, PropHouse, WallPart } from "../model/battlefield";
import type { FirstSight, Mood, Soil } from "../model/scenery";
import type { Footprint } from "./footprint";
import { spotOf } from "./footprint";
import type { Area, Point } from "./point";
import { atHeight, heightOf } from "./point";
import type { Level, Stairs } from "./storeys";
import { floorHeight, STOREY } from "./storeys";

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
  /** All the ground under it, a tree's crown too. It lies as high as the floor that the thing stands on. */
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
  readonly firstSight?: FirstSight;
  readonly surfaces: readonly Surface[];
  readonly pieces: readonly SceneryPiece[];
  /** What the pieces mean to the rules, in their order: each is one, but one with several feet one for each, and a house one for every part of its walls. */
  readonly obstacles: readonly Obstacle[];
  /** The floors of the houses fighters go into, one for each storey, the one on the ground too. */
  readonly floors: readonly Footprint[];
  /** The stairs in those houses. */
  readonly stairs: readonly Stairs[];
  /** Where each side sets up, in side order. */
  readonly deployment: readonly Area[];
}

/** The ground a piece of a board takes, where that is one: a house and whatever stands on several feet take none as a whole. */
export function groundOfPiece({ obstacles }: Pick<Board, "obstacles">, { at, turn }: SceneryPiece): Footprint | undefined {
  return obstacles.map(({ footprint }) => footprint).find((footprint) => footprint.at.x === at.x && footprint.at.z === at.z && footprint.turn === turn);
}

/** What a prop standing here means to the rules. `piece`, its place among the board's pieces, names its doors. */
export function obstaclesOf(prop: PropDefinition, at: Point, turn: number, piece: number): readonly Obstacle[] {
  const { size: { width, depth, height }, footing, feet, house, cover, blocksMovement } = prop;
  if (feet) return feet.map((foot) => groundUnder(foot, { at, turn })).map((ground): Obstacle => ({ footprint: ground, footing: blocksMovement ? ground : null, height, cover }));
  if (!house) return [{ footprint: groundOf(prop, at, turn), footing: blocksMovement ? groundUnder(footing ?? { width, depth, right: 0, front: 0 }, { at, turn }) : null, height, cover }];
  const walls = storeysOf(house).flatMap((storey) => storey.walls.map((part) => ({ part, level: storey.level })));
  return [
    ...walls.map(({ part, level }, index): Obstacle => {
      const footprint = groundUnder(part, { at: atHeight(at, floorHeight(level)), turn });
      // Whoever comes to a door walks through it.
      return part.kind === "door" ? { footprint, footing: null, height: STOREY, cover, wall: { kind: "door", id: `${piece}-${index}` } } : { footprint, footing: footprint, height: STOREY, cover, wall: { kind: part.kind } };
    }),
    ...(house.furniture ?? []).map((thing): Obstacle => {
      const footprint = groundUnder(thing, { at, turn });
      return { footprint, footing: footprint, height: thing.height, cover };
    }),
    // Stairs close the ground they stand on, and as much of the floor they come out on.
    ...stairsOf(house, { at, turn }).flatMap((stairs) => [stairs, { ...stairs, at: atHeight(stairs.at, heightOf(stairs.at) + STOREY) }].map((ground): Obstacle => ({ footprint: ground, footing: ground, height: STOREY, cover: "none" }))),
  ];
}

/** Every storey of a house with its walls, the one on the ground first. */
function storeysOf({ walls, storeys = [] }: PropHouse): readonly { readonly level: Level; readonly walls: readonly WallPart[] }[] {
  return [{ level: 0, walls }, ...storeys];
}

/** The floors of a house standing here, one for each storey, the one on the ground first: each goes out to the middle of its walls, on both sides of the house's middle as far as on the one where they are further off. */
export function floorsOf(house: PropHouse, { at, turn }: Pick<Footprint, "at" | "turn">): readonly Footprint[] {
  const furthest = (offs: readonly number[]) => Math.max(...offs.map(Math.abs));
  // Seen from its front, a house's right is toward its -X.
  const outline = house.outline?.map(({ right, front }): Point => ({ x: -right, z: front }));
  return storeysOf(house).map(({ level, walls }) => {
    const ends = house.outline ?? walls;
    return { at: atHeight(at, floorHeight(level)), turn, width: 2 * furthest(ends.map(({ right }) => right)), depth: 2 * furthest(ends.map(({ front }) => front)), ...(outline && { outline }) };
  });
}

/** The stairs of a house standing here. */
export function stairsOf({ stairs = [] }: PropHouse, { at, turn }: Pick<Footprint, "at" | "turn">): readonly Stairs[] {
  return stairs.map((flight) => groundUnder(flight, { at: atHeight(at, floorHeight(flight.from)), turn }));
}

/** All the ground a prop standing here covers. */
export function groundOf({ size }: PropDefinition, at: Point, turn: number): Footprint {
  return { at, width: size.width, depth: size.depth, turn };
}

/** The ground one part of a prop stands on. Seen from its front, a thing's right is toward its -X. */
function groundUnder({ width, depth, right, front, turn: by = 0 }: PropFooting & Partial<Pick<WallPart, "turn">>, { at, turn }: Pick<Footprint, "at" | "turn">): Footprint {
  return { at: spotOf({ at, turn }, -right, front), width, depth, turn: turn + by };
}
