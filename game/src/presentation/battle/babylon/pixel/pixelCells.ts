import { Mesh, VertexData } from "@babylonjs/core";
import type { Material, Scene } from "@babylonjs/core";
import type { TacticalHighlights } from "../../../../application/battle/tactics/tacticalBattle";
import type { Point } from "../../../../domain/battle/point";
import type { LatticeCell } from "../cellLattice";
import { keyOf } from "../cellLattice";

/** How a cell is lit: not at all, where to set fighters down, where to walk, whom to strike, who acts, and, looking the ground over, what is free to walk on and what is closed. */
export const LIT = { none: 0, zone: 1, walk: 2, target: 3, acting: 4, open: 5, closed: 6 } as const;

/** Where a cell's own numbers say how it is lit, and how many numbers it has. */
const STATE = 1;
const NUMBERS = 4;

/** Cells of the ground drawn as one shape, an instance for each, that can be lit one by one. */
export class PixelCells {
  readonly mesh: Mesh;
  private readonly data: Float32Array;
  private readonly places: ReadonlyMap<string, number>;
  private lit: number[] = [];

  /** `coverAt` gives each cell the number of what covers it; the cells lie `lift` metres over the ground. */
  constructor(name: string, scene: Scene, material: Material, cells: readonly LatticeCell[], corners: readonly Point[], coverAt: (cell: LatticeCell) => number, lift = 0) {
    this.mesh = new Mesh(name, scene);
    shapeOf(corners).applyToMesh(this.mesh);
    this.mesh.alwaysSelectAsActiveMesh = true;
    this.mesh.isPickable = false;
    this.mesh.material = material;
    const matrices = new Float32Array(cells.length * 16);
    this.data = new Float32Array(cells.length * NUMBERS);
    this.places = new Map(cells.map((cell, place) => [keyOf(cell.at), place]));
    cells.forEach((cell, place) => {
      matrices.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, cell.at.x, lift, cell.at.z, 1], place * 16);
      this.data.set([coverAt(cell), LIT.none, cell.past, cell.open], place * NUMBERS);
    });
    this.mesh.thinInstanceSetBuffer("matrix", matrices, 16, true);
    this.mesh.thinInstanceSetBuffer("cell", this.data, NUMBERS, false);
  }

  /** Lights these cells, and puts out the rest. */
  light(highlights: TacticalHighlights): void {
    const before = this.lit;
    this.lit = [];
    for (const place of before) this.data[place * NUMBERS + STATE] = LIT.none;
    const light = (cells: readonly Point[], state: number) => {
      for (const cell of cells) {
        const place = this.places.get(keyOf(cell));
        if (place === undefined) continue;
        this.data[place * NUMBERS + STATE] = state;
        this.lit.push(place);
      }
    };
    // The ground first, so everything else shows over it.
    light(highlights.open, LIT.open);
    light(highlights.closed, LIT.closed);
    light(highlights.zone, LIT.zone);
    light(highlights.walks, LIT.walk);
    light(highlights.targets, LIT.target);
    if (highlights.acting) light([highlights.acting], LIT.acting);
    if (before.length > 0 || this.lit.length > 0) this.mesh.thinInstanceBufferUpdated("cell");
  }

  dispose(): void {
    this.mesh.dispose();
  }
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
