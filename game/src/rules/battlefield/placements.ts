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

const anyTurn = (site: PlacementSite): QuarterTurns => rollBetween(site.random, 0, 3) as QuarterTurns;
const anySpot = (site: PlacementSite): Point => ({ x: site.random.next() * site.width, z: site.random.next() * site.depth });

/** Pieces anywhere there is room, turned any way. */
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
  const alongWidth = site.plan.rowsAlong === "width";
  const length = alongWidth ? site.width : site.depth;
  const across = alongWidth ? site.depth : site.width;
  const perRow = Math.ceil(count / 2);
  const slot = length / perRow;
  const halfDepth = site.prop.size.depth / 2;
  for (let index = 0; index < count; index += 1) {
    const first = index % 2 === 0;
    const along = slot * (Math.floor(index / 2) + 0.5) + (site.random.next() - 0.5) * slot * ROW_JITTER;
    for (let inset = halfDepth; inset <= across / 2; inset += SLIDE_STEP) {
      const out = first ? inset : across - inset;
      // Each row faces the other: south +Z and north -Z, or west +X and east -X.
      const placed = alongWidth ? site.put({ x: along, z: out }, first ? 0 : 2) : site.put({ x: out, z: along }, first ? 1 : 3);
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
