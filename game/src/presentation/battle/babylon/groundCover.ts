import type { Board } from "../../../domain/battle/board";
import type { GridSpace } from "../../../domain/battle/ports/gridSpace";
import type { Point } from "../../../domain/battle/point";
import { contains } from "../../../domain/battle/point";
import type { Soil } from "../../../domain/model/battlefield";
import type { CellLattice, LatticeCell } from "./cellLattice";
import { latticeOf } from "./cellLattice";
import { fraction } from "./shapeBuilder";

/** The board as a slab cut along its cells: which cells it has, and what each is covered with. Every look that draws a slab shares it. */

/** The kinds of ground a cell can be covered with, in the order they lie in the pixel looks' sheet of tiles. */
export const COVERS = ["grass", "earth", "rock", "cobble", "ash", "cinders", "crust", "lava_cracks", "ice", "snow", "flesh", "gristle", "flagstone", "mud", "gore", "bog", "stagnant", "sand", "scorched", "withered"] as const;
export type Cover = (typeof COVERS)[number];

/** What the slab is made of under its cover, as its sides show. */
export type Under = "earth" | "rock" | "basalt" | "ice" | "flesh";

/** The ground goes on this many cells past the grid: a whole ring, then a ragged one that keeps this share of its cells. */
const CELLS_PAST = 2;
const RAGGED_SHARE = 0.45;
/** How light the ground past the grid is, of what it would be on it. */
export const PAST_DARK = 0.8;
/** How deep the slab of ground is, in metres. */
export const SLAB_DEPTH = 2.6;
/** Ground with buildings this near, in metres, is worn. */
const WORN_NEAR = 0.7;
/** Patches of another cover: how wide, in metres, and what share of the ground they take. */
const PATCH_SIZE = 5;

/** What each terrain's cover is made of: its main ground, the patches in it, how much of it they take, and what lies under it. */
interface GroundMix {
  readonly main: Cover;
  readonly patch: Cover;
  readonly patches: number;
  readonly under: Under;
}
const MIXES: Readonly<Record<Soil, GroundMix>> = {
  grass: { main: "grass", patch: "earth", patches: 0.36, under: "earth" },
  earth: { main: "earth", patch: "grass", patches: 0.3, under: "earth" },
  rock: { main: "rock", patch: "earth", patches: 0.25, under: "rock" },
  ash: { main: "ash", patch: "cinders", patches: 0.32, under: "basalt" },
  brimstone: { main: "crust", patch: "lava_cracks", patches: 0.34, under: "basalt" },
  ice: { main: "ice", patch: "snow", patches: 0.4, under: "ice" },
  flesh: { main: "flesh", patch: "gristle", patches: 0.3, under: "flesh" },
  flagstone: { main: "flagstone", patch: "ash", patches: 0.22, under: "basalt" },
  mire: { main: "mud", patch: "gore", patches: 0.24, under: "earth" },
  marsh: { main: "bog", patch: "stagnant", patches: 0.34, under: "earth" },
  sand: { main: "sand", patch: "scorched", patches: 0.22, under: "earth" },
  blight: { main: "withered", patch: "mud", patches: 0.42, under: "earth" },
};
/** Grounds that people and wheels wear down round a house, and what they wear them down to. */
const WORN: Readonly<Partial<Record<Soil, Cover>>> = { grass: "earth", earth: "earth", blight: "mud" };
/** The ground a kind of surface laid on the board, such as a road, is covered with. */
const SURFACE_COVERS: Readonly<Record<string, Cover>> = { road: "cobble" };

/** Which ground covers a cell of this board. */
export function coverOf(cell: LatticeCell, board: Board): Cover {
  const mix = MIXES[board.soil];
  const surface = board.surfaces.find(({ area }) => contains(area, cell.at));
  const laid = surface ? SURFACE_COVERS[surface.kind] : undefined;
  if (laid) return laid;
  const worn = WORN[board.soil];
  if (worn && board.obstacles.some(({ area, blocksMovement, height }) => blocksMovement && height > 2.5 && area.x1 - area.x0 > 2 && nearTo(area, cell.at))) return worn;
  return patchiness(cell.at) < mix.patches ? mix.patch : mix.main;
}

function nearTo(area: { readonly x0: number; readonly x1: number; readonly z0: number; readonly z1: number }, at: Point): boolean {
  return at.x > area.x0 - WORN_NEAR && at.x < area.x1 + WORN_NEAR && at.z > area.z0 - WORN_NEAR && at.z < area.z1 + WORN_NEAR;
}

/** A smooth, repeatable number from 0 to 1 over the ground, for patches a few cells wide. */
function patchiness(at: Point): number {
  const [x, z] = [at.x / PATCH_SIZE, at.z / PATCH_SIZE];
  const [x0, z0] = [Math.floor(x), Math.floor(z)];
  const corner = (dx: number, dz: number) => fraction((x0 + dx) * 7919 + (z0 + dz) * 104_729);
  const [across, along] = [x - x0, z - z0];
  const near = corner(0, 0) * (1 - across) + corner(1, 0) * across;
  const far = corner(0, 1) * (1 - across) + corner(1, 1) * across;
  return near * (1 - along) + far * along;
}

/** What this board's slab is made of. */
export function underOf(board: Board): Under {
  return MIXES[board.soil].under;
}

/** The slab's cells: the grid's own, a whole ring past them, and a ragged one past that, whole where `keeps` says, so that a river running off the edge has no holes in its bed. */
export function slabLattice(space: GridSpace, keeps: (at: Point) => boolean): CellLattice {
  return latticeOf(space, CELLS_PAST, (cell) => cell.past === 1 || keeps(cell.at) || fraction(Math.round(cell.at.x * 97) * 31 + Math.round(cell.at.z * 89)) < RAGGED_SHARE);
}
