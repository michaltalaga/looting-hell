import type { Mesh } from "@babylonjs/core";
import { VertexData } from "@babylonjs/core";
import type { Point } from "../../../../domain/battle/point";
import type { CellLattice, LatticeCell } from "../../ground/cellLattice";
import type { Lie, LiquidBody } from "./liquidBody";
import { WET_BANK } from "./liquidBody";

/** What a corner of a sheet tells its material besides its place: how the liquid lies there (its shore, its bed and which way it runs), and where that is on the liquid's own surface, in metres, with 1 where it boils. */
export const LIE = "lie";
export const RUN = "run";

/** Where the ground ends, a stream falls this far, in metres, in this many rows, flying out this far, and is torn away on its way: it loses this much of its shore. */
const FALL = { deep: 2.7, rows: 6, out: 0.42, off: 0.08, tornBy: 1.9 } as const;
/** It runs this much faster as it falls. */
const FALLING = 2.4;
/** How many pieces a side of the ground's edge is cut into where a stream falls over it. */
const COLUMNS = 3;
/** A liquid spills over an edge of the ground only where it runs toward it: the least its way and the edge's may agree. */
const SPILLS = 0.1;

interface Corner {
  readonly place: readonly [number, number, number];
  readonly normal: readonly [number, number, number];
  readonly lie: Lie;
  readonly run: Point;
}

/** The surface of all a board's liquid of one kind, as triangles gathered into one mesh. */
export class LiquidSheet {
  /** The ground's cells that it covers, in part or whole, with how deep it gets there, in metres. */
  readonly wetted = new Map<LatticeCell, number>();
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly indices: number[] = [];
  private readonly lies: number[] = [];
  private readonly runs: number[] = [];

  /** How many triangles it has. */
  get triangles(): number {
    return this.indices.length / 3;
  }

  /** Lays a liquid on the ground's cells, over as many of them as it reaches with its wet banks, and lets it fall where they end. */
  lay(body: LiquidBody, { cells, corners, rim }: CellLattice): void {
    const size = Math.max(...corners.map(({ x, z }) => Math.hypot(x, z)));
    for (const cell of cells) {
      const middle = cell.at;
      const { shore, bed } = body.lieAt(middle);
      if (shore < -WET_BANK - size) continue;
      if (shore > -size) this.wetted.set(cell, Math.max(bed, this.wetted.get(cell) ?? 0));
      corners.forEach((corner, side) => {
        const next = corners[(side + 1) % corners.length] as Point;
        this.tile(body, middle, { x: middle.x + corner.x, z: middle.z + corner.z }, { x: middle.x + next.x, z: middle.z + next.z });
      });
    }
    for (const { from, to, cell } of rim) this.spill(body, from, to, { x: (from.x + to.x) / 2 - cell.at.x, z: (from.z + to.z) / 2 - cell.at.z });
  }

  /** Adds a grid of corners, row by row, as two triangles between each four of them. */
  grid(corners: readonly Corner[], columns: number, boils: boolean): void {
    const first = this.positions.length / 3;
    for (const corner of corners) this.corner(corner, boils);
    for (let row = 0; row + 1 < corners.length / columns; row += 1) {
      for (let column = 0; column + 1 < columns; column += 1) {
        const at = first + row * columns + column;
        this.indices.push(at, at + 1, at + columns + 1, at, at + columns + 1, at + columns);
      }
    }
  }

  applyTo(mesh: Mesh): void {
    Object.assign(new VertexData(), { positions: this.positions, normals: this.normals, indices: this.indices }).applyToMesh(mesh);
    mesh.setVerticesData(LIE, this.lies, false, 4);
    mesh.setVerticesData(RUN, this.runs, false, 3);
  }

  /** A third of a cell's side to its middle, cut into four, left out where the liquid doesn't reach. */
  private tile(body: LiquidBody, a: Point, b: Point, c: Point): void {
    const [ab, bc, ca] = [between(a, b), between(b, c), between(c, a)];
    for (const triangle of [[a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]] as const) {
      const lies = triangle.map((at) => body.lieAt(at));
      if (lies.every(({ shore }) => shore < -WET_BANK)) continue;
      const first = this.positions.length / 3;
      triangle.forEach((at, index) => this.corner({ place: [at.x, body.height, at.z], normal: [0, 1, 0], lie: lies[index] as Lie, run: at }, body.boils));
      this.indices.push(first, first + 1, first + 2);
    }
  }

  /** Lets the liquid fall over this edge of the ground, `out` being the way off it, where it runs toward it. */
  private spill(body: LiquidBody, from: Point, to: Point, out: Point): void {
    const along = Array.from({ length: COLUMNS + 1 }, (_, column) => between(from, to, column / COLUMNS));
    const lies = along.map((at) => body.lieAt(at));
    const length = Math.hypot(out.x, out.z) || 1;
    const way = { x: out.x / length, z: out.z / length };
    if (lies.every(({ shore, flow }) => shore <= 0 || flow.x * way.x + flow.z * way.z < SPILLS)) return;
    const corners = Array.from({ length: FALL.rows + 1 }, (_, row) => {
      const share = row / FALL.rows;
      // Thrown clear of the edge at first, then falling ever faster.
      const [down, clear] = [FALL.deep * share ** 1.5, FALL.off * Math.min(1, row) + FALL.out * share ** 0.75];
      const steep = Math.min(1, share * 2.5);
      return along.map((at, column): Corner => {
        const { shore, bed, flow } = lies[column] as Lie;
        return {
          place: [at.x + way.x * clear, body.height - down, at.z + way.z * clear],
          normal: [way.x * steep, 1 - steep * 0.85, way.z * steep],
          lie: { shore: shore - FALL.tornBy * share ** 2, bed, flow: { x: flow.x * (1 + (FALLING - 1) * steep), z: flow.z * (1 + (FALLING - 1) * steep) } },
          run: { x: at.x + Math.sign(flow.x) * down, z: at.z + Math.sign(flow.z) * down },
        };
      });
    });
    this.grid(corners.flat(), COLUMNS + 1, false);
  }

  private corner({ place, normal, lie, run }: Corner, boils: boolean): void {
    this.positions.push(...place);
    this.normals.push(...normal);
    this.lies.push(lie.shore, lie.bed, lie.flow.x, lie.flow.z);
    this.runs.push(run.x, run.z, boils ? 1 : 0);
  }
}

function between(from: Point, to: Point, share = 0.5): Point {
  return { x: from.x + (to.x - from.x) * share, z: from.z + (to.z - from.z) * share };
}
