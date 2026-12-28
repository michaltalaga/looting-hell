import { Vector3 } from "@babylonjs/core";
import type { Matrix } from "@babylonjs/core";
import type { DoorId } from "../../../domain/battle/board";
import type { Footprint } from "../../../domain/battle/footprint";
import { covers, spotOf } from "../../../domain/battle/footprint";
import type { Point } from "../../../domain/battle/point";
import { distanceTo } from "../uprightUnder";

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

/** A roof over this ground, whose ridge runs along it, or, over ground of another shape than a rectangle, which rises from all of its sides: how high its eaves and its ridge are, in metres, and from what height up the walls under it belong to it. */
export interface Roof {
  readonly ground: Footprint;
  readonly foot: number;
  readonly eaves: number;
  readonly ridge: number;
}

/** How far beside a door or a roof a click still means it, in pixels, as a door seen along its wall is thin. */
const BESIDE = 6;
/** How large the top of a roof that rises from all sides is taken to be, beside its foot: a cone's is a point, a hipped one's a ridge. */
const TOP_SHARE = 0.3;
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
export function isRoofAt(roof: Roof, spot: PageSpot, onPage: OnPage): boolean {
  const faces = roof.ground.outline ? risingFaces(roof, roof.ground.outline, onPage) : gabledFaces(roof, onPage);
  return faces.some((face) => isShown(face) && isWithin(face, spot));
}

type Face = readonly (PageSpot | null)[];

function gabledFaces({ ground, foot, eaves, ridge }: Roof, onPage: OnPage): readonly Face[] {
  const corner = (along: 1 | -1, aside: 1 | -1, height = eaves) => spotOver(ground, (along * ground.width) / 2, (aside * ground.depth) / 2, height, onPage);
  const top = (along: 1 | -1) => spotOver(ground, (along * ground.width) / 2, 0, ridge, onPage);
  const slopes = ([1, -1] as const).map((aside) => [corner(-1, aside), corner(1, aside), top(1), top(-1)]);
  const gables = ([1, -1] as const).map((along) => [corner(along, -1), corner(along, 1), top(along)]);
  const sides = ([[1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1], [-1, 1, 1, 1]] as const).map(([along, aside, nextAlong, nextAside]) => [corner(along, aside, foot), corner(nextAlong, nextAside, foot), corner(nextAlong, nextAside), corner(along, aside)]);
  const walls = eaves > foot ? sides : [];
  return [...slopes, ...gables, ...walls];
}

/** The walls and the slopes of a roof that rises from every side of the ground under it, whose corners these are. */
function risingFaces({ ground, foot, eaves, ridge }: Roof, corners: readonly Point[], onPage: OnPage): readonly Face[] {
  // The roof is as much wider than the walls as its eaves stand out.
  const wider = ground.width / (2 * Math.max(...corners.map(({ x }) => Math.abs(x))));
  const ring = (share: number, height: number) => corners.map(({ x, z }) => spotOver(ground, x * share, z * share, height, onPage));
  const rings = [ring(wider, foot), ring(wider, eaves), ring(wider * TOP_SHARE, ridge), ring(0, ridge)];
  return rings.slice(1).flatMap((over, index) => over.map((corner, at) => {
    const [under, next] = [rings[index] as Face, (at + 1) % corners.length];
    return [under[at] ?? null, under[next] ?? null, over[next] ?? null, corner];
  }));
}

/** The spot of the floor that somebody means who clicks the roof over it here: the one seen here as high as the eaves are, or the nearest to that. */
export function spotUnder({ eaves }: Roof, floor: Footprint, { x, y }: PageSpot, onPage: OnPage): Point {
  const spots = spread(floor.width).flatMap((right) => spread(floor.depth).map((front) => {
    const at = spotOf(floor, right, front);
    const seen = covers(floor, at) ? spotOver(floor, right, front, eaves, onPage) : null;
    return { at, away: seen ? Math.hypot(seen.x - x, seen.y - y) : Infinity };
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
function isWithin(corners: readonly PageSpot[], spot: PageSpot): boolean {
  const edges = corners.map((corner, index) => [corner, corners[(index + 1) % corners.length] as PageSpot] as const);
  const round = Math.sign(roundness(corners));
  // One seen edge-on is a line, with nothing inside.
  const isInside = round !== 0 && edges.every(([from, to]) => round * ((to.x - from.x) * (spot.y - from.y) - (to.y - from.y) * (spot.x - from.x)) >= 0);
  return isInside || edges.some(([from, to]) => distanceTo(spot, from, to) < BESIDE);
}

/** Twice the area of a shape in the picture: more than 0 where its corners go round one way, less where they go round the other. */
function roundness(corners: readonly PageSpot[]): number {
  return corners.reduce((sum, { x, y }, index) => {
    const next = corners[(index + 1) % corners.length] as PageSpot;
    return sum + x * next.y - next.x * y;
  }, 0);
}
