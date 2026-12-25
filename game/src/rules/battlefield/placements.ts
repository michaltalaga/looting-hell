import type { QuarterTurns } from "../../domain/battle/board";
import type { Placement, PlacementSite } from "../../domain/battle/ports/boardMaking";
import type { Point } from "../../domain/battle/point";
import { rollBetween } from "../../domain/ports/randomSource";

/** How many spots a placement tries for each piece before giving up on it. */
const ATTEMPTS_PER_PIECE = 30;
/** How far inward a piece in a row moves at a time while looking for room, in metres. */
const SLIDE_STEP = 0.5;
/** How far a piece in a row may stray from the middle of its slot, as a share of the slot. */
const ROW_JITTER = 0.4;
/** Pieces in one cluster. */
const CLUSTER_SIZE = 4;
/** How far a cluster's pieces spread from its centre, in sizes of the piece. */
const CLUSTER_SPREAD = 2;

/** How far a line across the board may lie from its middle, in metres. */
const LINE_DRIFT = 2;

/** Turned so that a front, a model's +Z, looks to the board's near side. */
const FRONT_TO_NEAR_SIDE: QuarterTurns = 2;

const anyTurn = (site: PlacementSite): QuarterTurns => (site.prop.hasFront ? FRONT_TO_NEAR_SIDE : (rollBetween(site.random, 0, 3) as QuarterTurns));
/** Turned along the board's width, one way or the other, so that pieces laid in a line don't all look the same. */
const alongWidth = (site: PlacementSite): QuarterTurns => (site.prop.hasFront || site.random.next() < 0.5 ? FRONT_TO_NEAR_SIDE : 0);
const anySpot = (site: PlacementSite): Point => ({ x: site.random.next() * site.width, z: site.random.next() * site.depth });

/** Pieces anywhere there is room, turned any way, or to be seen from the front where the prop has one. */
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
    for (let inset = halfDepth; inset <= across / 2; inset += SLIDE_STEP) {
      const out = first ? inset : across - inset;
      // Each row faces the other: south +Z and north -Z, or west +X and east -X.
      const placed = alongBoard ? site.put({ x: along, z: out }, first ? 0 : 2) : site.put({ x: out, z: along }, first ? 1 : 3);
      if (placed) break;
    }
  }
};

interface Slot {
  readonly at: Point;
  readonly turn: QuarterTurns;
}

/** A ring round the board's edges facing inward, like a cave's walls: pieces spread evenly round it. */
export const edges: Placement = (site, count) => {
  const along = site.prop.size.width + site.gap;
  const inset = site.prop.size.depth / 2;
  const { width, depth } = site;
  const sides = [
    { length: width, at: (s: number) => ({ x: s, z: inset }), turn: 0 as const },
    { length: depth, at: (s: number) => ({ x: width - inset, z: s }), turn: 3 as const },
    { length: width, at: (s: number) => ({ x: width - s, z: depth - inset }), turn: 2 as const },
    { length: depth, at: (s: number) => ({ x: inset, z: depth - s }), turn: 1 as const },
  ];
  const slots: Slot[] = sides.flatMap((side) => {
    const fit = Math.floor(side.length / along);
    return Array.from({ length: fit }, (_, index) => ({ at: side.at((index + 0.5) * (side.length / fit)), turn: side.turn }));
  });
  if (slots.length === 0) return;
  const start = rollBetween(site.random, 0, slots.length - 1);
  const step = slots.length / count;
  for (let index = 0; index < Math.min(count, slots.length); index += 1) {
    const slot = slots[(start + Math.floor(index * step)) % slots.length] as Slot;
    site.put(slot.at, slot.turn);
  }
};

/** Small groups round random centres, like barrels and crates left together. */
export const clusters: Placement = (site, count) => {
  const spread = Math.max(site.prop.size.width, site.prop.size.depth) * CLUSTER_SPREAD;
  let placed = 0;
  for (let attempt = 0; placed < count && attempt < count * ATTEMPTS_PER_PIECE;) {
    const centre = anySpot(site);
    const wanted = Math.min(CLUSTER_SIZE, count - placed);
    for (let inCluster = 0, tries = 0; inCluster < wanted && tries < wanted * ATTEMPTS_PER_PIECE; tries += 1, attempt += 1) {
      const at = { x: centre.x + (site.random.next() - 0.5) * 2 * spread, z: centre.z + (site.random.next() - 0.5) * 2 * spread };
      if (site.put(at, anyTurn(site))) {
        inCluster += 1;
        placed += 1;
      }
    }
  }
};

/**
 * One line of joined pieces across the board between the two sides, like a river or a wall. What such a line
 * begins with, where it begins with something else, stands at the left side, as seen from the board's near one, and
 * counts as a piece. The line always leaves a way through: the places left empty are spread along it, so no one has
 * far to go round.
 */
export const across: Placement = (site, count) => {
  const { width, depth } = site.prop.size;
  const deepest = Math.max(depth, site.lineStart?.size.depth ?? 0);
  const z = site.depth / 2 + (site.random.next() - 0.5) * 2 * Math.min(LINE_DRIFT, (site.depth - deepest) / 2);
  const taken = startLine(site, z);
  const places = Math.floor((site.width - taken) / width);
  const ways = Math.max(1, places - (taken > 0 ? count - 1 : count));
  // A line with nothing at its start is centred; one with something there joins it.
  const start = taken || (site.width - places * width) / 2;
  const empty = new Set(Array.from({ length: ways }, (_, way) => rollBetween(site.random, Math.floor((way * places) / ways), Math.floor(((way + 1) * places) / ways) - 1)));
  for (let place = 0; place < places; place += 1) {
    if (!empty.has(place)) site.put({ x: start + (place + 0.5) * width, z }, alongWidth(site), 0);
  }
};

/** Puts what a line begins with at the board's side, where it begins with anything, and says how much of the width that took, in metres. */
function startLine(site: PlacementSite, z: number): number {
  const { lineStart } = site;
  return lineStart && site.put({ x: lineStart.size.width / 2, z }, FRONT_TO_NEAR_SIDE, 0, lineStart) ? lineStart.size.width : 0;
}
