import { Vector3 } from "@babylonjs/core";
import type { Matrix } from "@babylonjs/core";
import type { DoorId } from "../../../domain/battle/board";
import type { Footprint } from "../../../domain/battle/footprint";
import { spotOf } from "../../../domain/battle/footprint";
import type { Point } from "../../../domain/battle/point";

/** What of a house a click is on: a door, or the roof, which means the ground it hides. */
export type HousePick = { readonly doorId: DoorId } | { readonly ground: Point };

/** A spot of the picture, in pixels, down from its top. */
export interface PageSpot {
  readonly x: number;
  readonly y: number;
}

/** Where a spot over the board is in the picture; null for one that can't be in it, such as behind the camera. */
export type OnPage = (spot: Vector3) => PageSpot | null;

/** A door's leaf as it hangs, and from which of its sides it is seen, as the rest of the house may hide it. */
export interface HungLeaf {
  readonly place: Matrix;
  readonly width: number;
  readonly height: number;
  readonly seenFrom: "both" | "outside" | "nowhere";
}

/** A roof over this ground, whose ridge runs along it: how high its eaves and its ridge are, in metres, and from what height up the walls under it belong to it. */
export interface Roof {
  readonly ground: Footprint;
  readonly foot: number;
  readonly eaves: number;
  readonly ridge: number;
}

/** How far beside a door or a roof a click still means it, in pixels, as a door seen along its wall is thin. */
const BESIDE = 6;
/** The spots under a roof that a click on it may mean: how far apart, and how far from the walls at least, in metres. */
const SPOTS_APART = 0.4;
const OFF_THE_WALLS = 0.6;

/** Whether a door's leaf is seen at this spot of the picture. */
export function isLeafAt({ place, width, height, seenFrom }: HungLeaf, spot: PageSpot, onPage: OnPage): boolean {
  if (seenFrom === "nowhere") return false;
  const corners = [[-1, 0], [1, 0], [1, 1], [-1, 1]].map(([across = 0, up = 0]) => onPage(Vector3.TransformCoordinates(new Vector3((across * width) / 2, up * height, 0), place)));
  return isShown(corners) && (seenFrom === "both" || roundness(corners) >= 0) && isWithin(corners, spot);
}

/** Whether a roof is seen at this spot of the picture: one of its slopes, of the gables between them, or of the walls that belong to it. */
export function isRoofAt({ ground, foot, eaves, ridge }: Roof, spot: PageSpot, onPage: OnPage): boolean {
  const corner = (along: 1 | -1, aside: 1 | -1, height = eaves) => spotOver(ground, (along * ground.width) / 2, (aside * ground.depth) / 2, height, onPage);
  const top = (along: 1 | -1) => spotOver(ground, (along * ground.width) / 2, 0, ridge, onPage);
  const slopes = ([1, -1] as const).map((aside) => [corner(-1, aside), corner(1, aside), top(1), top(-1)]);
  const gables = ([1, -1] as const).map((along) => [corner(along, -1), corner(along, 1), top(along)]);
  const sides = ([[1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1], [-1, 1, 1, 1]] as const).map(([along, aside, nextAlong, nextAside]) => [corner(along, aside, foot), corner(nextAlong, nextAside, foot), corner(nextAlong, nextAside), corner(along, aside)]);
  const walls = eaves > foot ? sides : [];
  return [...slopes, ...gables, ...walls].some((face) => isShown(face) && isWithin(face, spot));
}

/** The spot of the floor that somebody means who clicks the roof over it here: the one seen here as high as the eaves are, or the nearest to that. */
export function spotUnder({ eaves }: Roof, floor: Footprint, { x, y }: PageSpot, onPage: OnPage): Point {
  const spots = spread(floor.width).flatMap((right) => spread(floor.depth).map((front) => {
    const seen = spotOver(floor, right, front, eaves, onPage);
    return { at: spotOf(floor, right, front), away: seen ? Math.hypot(seen.x - x, seen.y - y) : Infinity };
  }));
  return spots.reduce((nearest, spot) => (spot.away < nearest.away ? spot : nearest)).at;
}

/** Spots spread evenly over a floor this long, from its middle. */
function spread(length: number): readonly number[] {
  const most = length / 2 - OFF_THE_WALLS;
  const steps = Math.ceil((2 * most) / SPOTS_APART);
  return Array.from({ length: steps + 1 }, (_, step) => most * ((2 * step) / steps - 1));
}

/** Where the picture shows a spot of a thing, given to its own two ways from its middle, so high over the ground. */
function spotOver(thing: Footprint, x: number, z: number, height: number, onPage: OnPage): PageSpot | null {
  const at = spotOf(thing, x, z);
  return onPage(new Vector3(at.x, height, at.z));
}

const isShown = (corners: readonly (PageSpot | null)[]): corners is readonly PageSpot[] => corners.every((corner) => corner !== null);

/** Whether a spot of the picture is on a shape with these corners, or right beside it. */
function isWithin(corners: readonly PageSpot[], { x, y }: PageSpot): boolean {
  const round = Math.sign(roundness(corners)) || 1;
  return corners.every((corner, index) => {
    const next = corners[(index + 1) % corners.length] as PageSpot;
    const [along, down] = [next.x - corner.x, next.y - corner.y];
    // How far the spot is on the inner side of this edge.
    return (round * (along * (y - corner.y) - down * (x - corner.x))) / (Math.hypot(along, down) || 1) > -BESIDE;
  });
}

/** Twice the area of a shape in the picture: more than 0 where its corners go round one way, less where they go round the other. */
function roundness(corners: readonly PageSpot[]): number {
  return corners.reduce((sum, { x, y }, index) => {
    const next = corners[(index + 1) % corners.length] as PageSpot;
    return sum + x * next.y - next.x * y;
  }, 0);
}
