import type { Board } from "../../../domain/battle/board";
import type { DeploymentPlan } from "../../../domain/battle/ports/deploymentPlan";
import type { GridSpace } from "../../../domain/battle/ports/gridSpace";
import type { Point } from "../../../domain/battle/point";
import { contains } from "../../../domain/battle/point";

/** The share of the board, from its far edge, the second side may set up anywhere in. */
const FAR_SHARE = 0.5;

/**
 * The first side sets up in its strip along the south edge, as the board's layout planned it (with the
 * nearest cells added when the strip holds too few); the second anywhere in the board's north half.
 */
export const EDGE_AND_FAR_HALF: DeploymentPlan = {
  zone(board: Board, space: GridSpace, sideIndex: number, fighters: number): readonly Point[] {
    if (sideIndex > 0) return space.cells.filter((cell) => cell.z >= board.depth * (1 - FAR_SHARE));
    const strip = board.deployment[0];
    if (!strip) return [];
    const inside = space.cells.filter((cell) => contains(strip, cell));
    if (inside.length >= fighters) return inside;
    const middle = { x: (strip.x0 + strip.x1) / 2, z: (strip.z0 + strip.z1) / 2 };
    const nearest = space.cells.filter((cell) => !contains(strip, cell)).sort((a, b) => Math.hypot(a.x - middle.x, a.z - middle.z) - Math.hypot(b.x - middle.x, b.z - middle.z));
    return [...inside, ...nearest.slice(0, fighters - inside.length)];
  },
};
