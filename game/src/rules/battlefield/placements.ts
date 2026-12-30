import type { Placement, PlacementSite, PutWays } from "../../domain/battle/ports/boardMaking";
import type { Point } from "../../domain/battle/point";
import { rollBetween } from "../../domain/ports/randomSource";

/** How many spots a placement tries for each piece before giving up on it. */
const ATTEMPTS_PER_PIECE = 30;
/** How far inward from its edge of the board a piece moves at a time while looking for room, in metres. */
const SLIDE_STEP = 0.5;
/** How far from its edge a piece of a ring round the board may move to where it fits, in metres. */
const RING_DRIFT = 2;
/** How far a piece in a row may stray from the middle of its slot, as a share of the slot. */
const ROW_JITTER = 0.4;
/** Pieces in one cluster. */
const CLUSTER_SIZE = 4;
/** How far a cluster's pieces spread from its centre, in sizes of the piece, and at least in cells, so that small ones find room beside those that share one. */
const CLUSTER_SPREAD = 2;
const CLUSTER_SPREAD_CELLS = 1.5;

/** How many pieces may stand in a ring in one cell, the metres they leave between them there, and how far past the cell's edge they may reach: a fighter in the middle of the next one still has room. */
const RINGS = [2, 3, 4];
const RING_GAP = 0.02;
const RING_OVER = 0.25;
const FULL_TURN = 2 * Math.PI;

/** How far a line across the board may lie from its middle, in metres. */
const LINE_DRIFT = 2;

/** Pieces that join up into a line stand right where they are put, with nothing between them. */
const JOINED: PutWays = { room: 0, exactly: true };

/** Turned so that a front, a model's +Z, looks to the board's near side, in degrees. */
const FRONT_TO_NEAR_SIDE = 180;

/** Turned any of the ways things lie along the cells, or to be seen from the front where the prop has one. */
const anyTurn = ({ prop, seating: { turns }, random }: PlacementSite): number => (prop.hasFront ? FRONT_TO_NEAR_SIDE : (turns[rollBetween(random, 0, turns.length - 1)] as number));
/** Turned along the board's width, one way or the other, so that pieces laid in a line don't all look the same. */
const alongWidth = (site: PlacementSite): number => (site.prop.hasFront || site.random.next() < 0.5 ? FRONT_TO_NEAR_SIDE : 0);
const anySpot = ({ random, ground: { x0, z0, x1, z1 } }: PlacementSite): Point => ({ x: x0 + random.next() * (x1 - x0), z: z0 + random.next() * (z1 - z0) });

/** Pieces anywhere there is room. */
export const scatter: Placement = (site, count) => {
  let placed = 0;
  for (let attempt = 0; placed < count && attempt < count * ATTEMPTS_PER_PIECE; attempt += 1) {
    if (site.put(anySpot(site), anyTurn(site))) placed += 1;
  }
};

/**
 * Two rows facing each other across the board, like houses along a street, running the way the
 * layout says: each piece starts at its edge and moves inward until it finds room, so later rows
 * line up in front of earlier ones.
 */
export const rows: Placement = (site, count) => {
  const alongBoard = site.plan.rowsAlong === "width";
  const length = alongBoard ? site.width : site.depth;
  const across = alongBoard ? site.depth : site.width;
  const perRow = Math.ceil(count / 2);
  const slot = length / perRow;
  const halfDepth = site.prop.size.depth / 2;
  for (let index = 0; index < count; index += 1) {
    const first = index % 2 === 0;
    const along = slot * (Math.floor(index / 2) + 0.5) + (site.random.next() - 0.5) * slot * ROW_JITTER;
    // Each row faces the other: south +Z and north -Z, or west +X and east -X.
    slideIn(across / 2, (inset) => {
      const out = first ? halfDepth + inset : across - halfDepth - inset;
      return alongBoard ? site.put({ x: along, z: out }, first ? 0 : 180) : site.put({ x: out, z: along }, first ? 90 : 270);
    });
  }
};

/** Tries to put a piece down at its edge of the board, then further in step by step, up to so many metres, and says whether it found room. */
function slideIn(farthest: number, put: (inset: number) => boolean): boolean {
  for (let inset = 0; inset <= farthest; inset += SLIDE_STEP) {
    if (put(inset)) return true;
  }
  return false;
}

/** In the middle of the side furthest from where a warband comes in, facing it, as a gate that everything there leads up to; more than one stand beside each other. */
export const farSide: Placement = (site, count) => {
  const apart = site.prop.size.width + site.gap;
  for (let index = 0; index < count; index += 1) {
    const x = site.width / 2 + (index - (count - 1) / 2) * apart;
    slideIn(site.depth / 2, (inset) => site.put({ x, z: site.depth - site.prop.size.depth / 2 - inset }, FRONT_TO_NEAR_SIDE));
  }
};

/** A place in a ring round the board: its spot when it stands so far in from its edge, and which way it faces there. */
interface Slot {
  at(inset: number): Point;
  readonly turn: number;
}

/** A ring round the board's edges facing inward, like a cave's walls: pieces spread evenly round it. */
export const edges: Placement = (site, count) => {
  const along = site.prop.size.width + site.gap;
  const { width, depth } = site;
  const sides = [
    { length: width, at: (s: number, inset: number) => ({ x: s, z: inset }), turn: 0 },
    { length: depth, at: (s: number, inset: number) => ({ x: width - inset, z: s }), turn: 270 },
    { length: width, at: (s: number, inset: number) => ({ x: width - s, z: depth - inset }), turn: 180 },
    { length: depth, at: (s: number, inset: number) => ({ x: inset, z: depth - s }), turn: 90 },
  ];
  const slots: Slot[] = sides.flatMap((side) => {
    const fit = Math.floor(side.length / along);
    return Array.from({ length: fit }, (_, index) => ({ at: (inset) => side.at((index + 0.5) * (side.length / fit), site.prop.size.depth / 2 + inset), turn: side.turn }));
  });
  if (slots.length === 0) return;
  const start = rollBetween(site.random, 0, slots.length - 1);
  const step = slots.length / count;
  for (let index = 0; index < Math.min(count, slots.length); index += 1) {
    const slot = slots[(start + Math.floor(index * step)) % slots.length] as Slot;
    // A hole in the ring would be worse than a piece that lies askew on the cells.
    if (!slideIn(RING_DRIFT, (inset) => site.put(slot.at(inset), slot.turn))) site.put(slot.at(0), slot.turn, { exactly: true });
  }
};

/** Small groups round random centres, like barrels and crates left together. Things small enough share a cell. */
export const clusters: Placement = (site, count) => {
  const together = mostInRing(site);
  let placed = 0;
  for (let attempt = 0; placed < count && attempt < count * ATTEMPTS_PER_PIECE;) {
    const centre = anySpot(site);
    const wanted = Math.min(CLUSTER_SIZE, count - placed);
    for (let inCluster = 0, tries = 0; inCluster < wanted && tries < wanted * ATTEMPTS_PER_PIECE; tries += 1, attempt += 1) {
      const put = putTogether(site, near(site, centre), Math.min(together, wanted - inCluster));
      inCluster += put;
      placed += put;
    }
  }
};

/** A spot at random not far from another, for one more of a group. */
function near({ prop, random, seating }: PlacementSite, { x, z }: Point): Point {
  const spread = Math.max(Math.max(prop.size.width, prop.size.depth) * CLUSTER_SPREAD, 2 * seating.cellRadius * CLUSTER_SPREAD_CELLS);
  return { x: x + (random.next() - 0.5) * 2 * spread, z: z + (random.next() - 0.5) * 2 * spread };
}

/** Puts this many pieces down round one spot, and says how many found room: one alone where it fits, more in a ring in the middle of a cell. */
function putTogether(site: PlacementSite, at: Point, count: number): number {
  if (count === 1) return site.put(at, anyTurn(site)) ? 1 : 0;
  const middle = site.seating.middleNear(at);
  const radius = ringRadius(site, count);
  const turnAt = (round: number) => (site.prop.hasFront ? FRONT_TO_NEAR_SIDE : (round / FULL_TURN) * 360);
  const start = site.random.next() * FULL_TURN;
  return Array.from({ length: count }, (_, index) => start + (index * FULL_TURN) / count).filter((round) => site.put({ x: middle.x + radius * Math.sin(round), z: middle.z + radius * Math.cos(round) }, turnAt(round), { room: 0, exactly: true })).length;
}

/** How far from the middle of a ring its pieces stand, so that they don't touch: back to back, or, where they have a front to show, however they come to lie. */
function ringRadius({ prop: { size, hasFront } }: PlacementSite, count: number): number {
  if (hasFront) return (Math.hypot(size.width, size.depth) + RING_GAP) / (2 * Math.sin(Math.PI / count));
  return (size.width / Math.tan(Math.PI / count) + size.depth) / 2 + RING_GAP;
}

/** How many of the rule's pieces fit in one cell: one, where fewer than two do or they block nobody, so that no cell need be shared. */
function mostInRing(site: PlacementSite): number {
  const { prop, seating } = site;
  const { width, depth } = prop.size;
  const reach = (count: number) => (prop.hasFront ? ringRadius(site, count) + Math.max(width, depth) / 2 : Math.hypot(ringRadius(site, count) + depth / 2, width / 2));
  const fits = (count: number) => reach(count) <= seating.cellRadius + RING_OVER;
  return prop.blocksMovement ? Math.max(1, ...RINGS.filter(fits)) : 1;
}

/**
 * One line of joined pieces across the board between the two sides, like a river or a wall, along the board's
 * cells. What such a line begins with, where it begins with something else, stands at the left side, as seen from
 * the board's near one, and counts as a piece. The line always leaves a way through: the places left empty are
 * spread along it, so no one has far to go round.
 */
export const across: Placement = (site, count) => {
  const { width, depth } = site.prop.size;
  const deepest = Math.max(depth, site.lineStart?.size.depth ?? 0);
  const z = lineNear(site, site.depth / 2 + (site.random.next() - 0.5) * 2 * Math.min(LINE_DRIFT, (site.depth - deepest) / 2));
  const taken = startLine(site, z);
  const places = Math.floor((site.width - taken) / width);
  const ways = Math.max(1, places - (taken > 0 ? count - 1 : count));
  // A line with nothing at its start is centred; one with something there joins it.
  const start = taken || (site.width - places * width) / 2;
  const empty = new Set(Array.from({ length: ways }, (_, way) => rollBetween(site.random, Math.floor((way * places) / ways), Math.floor(((way + 1) * places) / ways) - 1)));
  for (let place = 0; place < places; place += 1) {
    if (!empty.has(place)) site.put({ x: start + (place + 0.5) * width, z }, alongWidth(site), JOINED);
  }
};

/** How far along the board a line lies that is wanted about here: where its pieces fit the cells best. */
function lineNear({ width, prop, seating }: PlacementSite, z: number): number {
  const [seat] = seating.seats({ at: { x: width / 2, z }, width: prop.size.width, depth: prop.footing?.depth ?? prop.size.depth, turn: 0 });
  return seat?.at.z ?? z;
}

/** Puts what a line begins with at the board's side, where it begins with anything, and says how much of the width that took, in metres. */
function startLine(site: PlacementSite, z: number): number {
  const { lineStart } = site;
  return lineStart && site.put({ x: lineStart.size.width / 2, z }, FRONT_TO_NEAR_SIDE, { ...JOINED, prop: lineStart }) ? lineStart.size.width : 0;
}
