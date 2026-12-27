import { Mesh, VertexData } from "@babylonjs/core";
import type { Material, Scene } from "@babylonjs/core";
import type { TacticalHighlights } from "../../../../application/battle/tactics/tacticalHighlights";
import type { WatchedGround } from "../../../../domain/battle/noticing";
import type { Footprint } from "../../../../domain/battle/footprint";
import { seenFrom } from "../../../../domain/battle/footprint";
import type { Point } from "../../../../domain/battle/point";
import type { LatticeCell, PatchCell } from "../cellLattice";
import { keyOf, patchOf } from "../cellLattice";
import { lyingOn } from "../leaning";

/** How a cell is lit: not at all, where to walk, whom to strike, who acts, looking the ground over, what is free to walk on and what is closed, where to carry out what they came for, and last what the player points at, to go there or to strike. */
export const LIT = { none: 0, walk: 1, target: 2, acting: 3, open: 4, closed: 5, wayOut: 6, pointedWalk: 7, pointedStrike: 8 } as const;

/** How guards watch a cell: they would hear somebody there, or see them. */
export const WATCHED = { heard: 1, seen: 2 } as const;
/** The number that says how a cell is lit has that in its lowest bits; from these on, whether it is watched, and a bit for each of its sides that the watched ground ends at. */
export const WATCHED_FROM = 4;
export const RIM_FROM = 6;
const LIT_BITS = (1 << WATCHED_FROM) - 1;

/** Where a cell's own numbers say how it is lit, and how many numbers it has. */
const STATE = 1;
const NUMBERS = 4;
/** How a cell says which floor it lies on, or which hole is in it: the way that is turned and its middle, both as the floor's own two ways have them, and half its sides. */
const FLOOR_NUMBERS = 4;
const HALVES = 2;
/** What a cell on no floor has for its sides, which nothing lies within. */
const NOWHERE = -1;
const LEVEL: Point = { x: 0, z: 0 };

/** What the cells of a sheet show, each its own. */
export interface CellShows {
  /** The number of what covers it. */
  readonly coverAt: (cell: LatticeCell) => number;
  /** The floor that all or a part of it lies on. */
  readonly floorAt?: (cell: LatticeCell) => Footprint | null;
  /** The hole that all or a part of it is cut by. Where one of the two is said, both are. */
  readonly holeAt?: (cell: LatticeCell) => Footprint | null;
  /** How much higher it gets with each metre over the board, as on stairs. */
  readonly riseAt?: (at: Point) => Point;
}

/** Cells of the ground drawn as one shape, an instance for each, that can be lit one by one. */
export class PixelCells {
  readonly mesh: Mesh;
  private readonly data: Float32Array;
  private readonly places: ReadonlyMap<string, number>;
  private readonly corners: readonly Point[];
  private lit: number[] = [];
  /** The watched ground as shown last, and what shows it: it stays the same one until it changes. */
  private watched: { readonly ground: WatchedGround; readonly patch: readonly PatchCell[] } | null = null;

  /** The cells lie `lift` metres over the ground, or their floor. */
  constructor(name: string, scene: Scene, material: Material, cells: readonly LatticeCell[], corners: readonly Point[], { coverAt, floorAt, holeAt, riseAt = () => LEVEL }: CellShows, lift = 0) {
    this.corners = corners;
    this.mesh = new Mesh(name, scene);
    shapeOf(corners).applyToMesh(this.mesh);
    this.mesh.alwaysSelectAsActiveMesh = true;
    this.mesh.isPickable = false;
    this.mesh.material = material;
    const matrices = new Float32Array(cells.length * 16);
    this.data = new Float32Array(cells.length * NUMBERS);
    this.places = new Map(cells.map((cell, place) => [keyOf(cell.at), place]));
    cells.forEach((cell, place) => {
      matrices.set(lyingOn(cell.at, riseAt(cell.at), lift).asArray(), place * 16);
      this.data.set([coverAt(cell), LIT.none, cell.past, cell.open], place * NUMBERS);
    });
    this.mesh.thinInstanceSetBuffer("matrix", matrices, 16, true);
    this.mesh.thinInstanceSetBuffer("cell", this.data, NUMBERS, false);
    if (floorAt) this.lay("floor", cells.map(floorAt));
    if (holeAt) this.lay("hole", cells.map(holeAt));
  }

  /** Lights these cells, and puts out the rest. A cell that is watched shows that under any other light. */
  light(highlights: TacticalHighlights): void {
    const before = this.lit;
    this.lit = [];
    for (const place of before) this.data[place * NUMBERS + STATE] = LIT.none;
    const show = (cell: Point, showing: (before: number) => number) => {
      const place = this.places.get(keyOf(cell));
      if (place === undefined) return;
      const number = place * NUMBERS + STATE;
      this.data[number] = showing(this.data[number] as number);
      this.lit.push(place);
    };
    const light = (cells: readonly Point[], state: number) => {
      for (const cell of cells) show(cell, (so) => (so & ~LIT_BITS) | state);
    };
    const { seen } = highlights.watched;
    this.patchOver(highlights.watched).forEach(({ at, rim }, index) => show(at, () => ((index < seen.length ? WATCHED.seen : WATCHED.heard) << WATCHED_FROM) | (rim << RIM_FROM)));
    // The ground first, so everything else shows over it.
    light(highlights.open, LIT.open);
    light(highlights.closed, LIT.closed);
    light(highlights.walks, LIT.walk);
    light(highlights.wayOut, LIT.wayOut);
    light(highlights.targets, LIT.target);
    if (highlights.acting) light([highlights.acting], LIT.acting);
    if (highlights.pointed) light([highlights.pointed.at], highlights.pointed.does === "walk" ? LIT.pointedWalk : LIT.pointedStrike);
    if (before.length > 0 || this.lit.length > 0) this.mesh.thinInstanceBufferUpdated("cell");
  }

  dispose(): void {
    this.mesh.dispose();
  }

  /** The watched ground as a patch: first what is seen, then what is only heard. */
  private patchOver(ground: WatchedGround): readonly PatchCell[] {
    if (this.watched?.ground !== ground) this.watched = { ground, patch: patchOf([...ground.seen, ...ground.heard], this.corners) };
    return this.watched.patch;
  }

  /** Has each cell know the floor, or the hole, that it lies on. */
  private lay(what: "floor" | "hole", under: readonly (Footprint | null)[]): void {
    const lies = under.flatMap((each) => (each ? lieOf(each) : Array<number>(FLOOR_NUMBERS).fill(0)));
    const halves = under.flatMap((each) => (each ? [each.width / 2, each.depth / 2] : [NOWHERE, NOWHERE]));
    this.mesh.thinInstanceSetBuffer(`${what}Lie`, new Float32Array(lies), FLOOR_NUMBERS, true);
    this.mesh.thinInstanceSetBuffer(`${what}Halves`, new Float32Array(halves), HALVES, true);
  }
}

/** The way a floor is turned (cosine, sine), and its middle along its own two ways. */
function lieOf({ at, turn }: Footprint): readonly number[] {
  const angle = (turn * Math.PI) / 180;
  const middle = seenFrom({ at: { x: 0, z: 0 }, turn }, at);
  return [Math.cos(angle), Math.sin(angle), middle.x, middle.z];
}

/** A cell's top: a triangle of its own for each side, so each point knows which side it lies by. */
function shapeOf(corners: readonly Point[]): VertexData {
  const sides = corners.map((corner, side) => ({ corner, next: corners[(side + 1) % corners.length] as Point, side }));
  return Object.assign(new VertexData(), {
    positions: sides.flatMap(({ corner, next }) => [0, 0, 0, next.x, 0, next.z, corner.x, 0, corner.z]),
    normals: sides.flatMap(() => [0, 1, 0, 0, 1, 0, 0, 1, 0]),
    uvs: sides.flatMap(({ side }) => [0, side, 1, side, 1, side]),
    indices: sides.flatMap(({ side }) => [side * 3, side * 3 + 1, side * 3 + 2]),
  });
}
