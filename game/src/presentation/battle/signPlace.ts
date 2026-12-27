import type { Point } from "../../domain/battle/point";
import { distanceFor } from "./boardSight";
import type { BoardStage, Placed, ScreenSpot } from "./boardStage";
import type { Picture } from "./clearPart";
import { overlaps } from "./clearPart";

/** How far the middle of a sign stays from the picture's edge and what lies over the board, in pixels: room for its words. */
const EDGE = { across: 84, along: 22 };
/** How long a sign's stalk may be, in pixels, the best first: long, it stands over the heads and names of those round the spot, shorter only where there is no room above. */
const STALKS = [52, 30, 8];
/** How high the sign itself is, in pixels. */
const HIGH = 26;
/** How far ahead of the viewer a spot has to lie at least to be looked for in the picture, as a share of how far what they look at is. */
const LEAST_AHEAD = 1 / 3;

/**
 * Where a sign stands in the picture: on a stalk of so many pixels over its spot, or where that is out of sight, at the edge on the way there, with the
 * way to point, in radians clockwise from straight up.
 */
export type SignPlace = { readonly x: number; readonly y: number } & ({ readonly stalk: number } | { readonly points: number });

/** Places a sign so that it is always seen: over its spot of the board, or at the edge of the picture's clear part on the side where that lies. */
export function signPlace(sign: Placed, stage: BoardStage, { width, height, over, clear }: Picture): SignPlace {
  const [{ x, y }] = stage.screenSpots([{ ...sign, at: beforeViewer(sign.at, stage) }], width, height, "chest") as [ScreenSpot];
  const panels = over();
  const stalk = STALKS.find((long) => {
    const room = { left: x - EDGE.across, right: x + EDGE.across, top: y - long - HIGH, bottom: y };
    return room.left >= 0 && room.right <= width && room.top >= 0 && room.bottom <= height && !panels.some((panel) => overlaps(panel, room));
  });
  if (stalk !== undefined) return { x, y, stalk };
  const within = clear();
  const middle = { x: (within.left + within.right) / 2, y: (within.top + within.bottom) / 2 };
  const way = { x: x - middle.x, y: y - middle.y };
  const room = { x: Math.max(0, (within.right - within.left) / 2 - EDGE.across), y: Math.max(0, (within.bottom - within.top) / 2 - EDGE.along) };
  const share = Math.min(1, room.x / Math.abs(way.x), room.y / Math.abs(way.y));
  return { x: middle.x + way.x * share, y: middle.y + way.y * share, points: Math.atan2(way.x, -way.y) };
}

/** The same spot, or where that is beside the viewer or behind their back, from where it would show on the wrong side, one on the way there from what they look at. */
function beforeViewer(at: Point, { sight }: BoardStage): Point {
  if (!sight) return at;
  const { aim, yaw, pitch, metresHigh } = sight;
  const distance = distanceFor(metresHigh);
  const [x, z] = [at.x - aim.x, at.z - aim.z];
  const nearer = -(Math.sin(yaw) * x + Math.cos(yaw) * z) * Math.cos(pitch);
  const nearest = distance * (1 - LEAST_AHEAD);
  if (nearer <= nearest) return at;
  const share = nearest / nearer;
  return { ...at, x: aim.x + x * share, z: aim.z + z * share };
}
