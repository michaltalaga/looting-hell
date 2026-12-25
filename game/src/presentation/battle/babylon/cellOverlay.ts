import { Color3, Matrix, Mesh, MeshBuilder, StandardMaterial, Vector3, VertexData } from "@babylonjs/core";
import type { LinesMesh, Scene } from "@babylonjs/core";
import type { TacticalHighlights } from "../../../application/battle/tactics/tacticalBattle";
import type { GridSpace } from "../../../domain/battle/ports/gridSpace";
import type { Point } from "../../../domain/battle/point";
import { keyOf } from "./cellLattice";
import { InstanceBatch } from "./instanceBatch";

/** How far above the ground the grid and its lit cells sit, so the ground never covers them, in metres. */
const GRID_LIFT = 0.025;
const FILL_LIFT = 0.035;
/** A lit cell's fill as a share of its cell, leaving a dark seam between neighbours. */
const FILL_SHARE = 0.9;
/** The lines of the grid, drawn over the ground: dark ones, as the pixel looks draw them. */
const LINES = { colour: "#1a120a", alpha: 0.34 };
const FILL_ALPHA = 0.3;
/** What each kind of lit cell is filled with: where to set fighters down, where to walk, whom to strike, who acts, and, looking the ground over, what is free to walk on and what is closed. */
const ZONE_COLOUR = Color3.FromHexString("#e0a43a");
const WALK_COLOUR = Color3.FromHexString("#5c8de8");
const TARGET_COLOUR = Color3.FromHexString("#e8452c");
const ACTING_COLOUR = Color3.FromHexString("#fff2c0");
const OPEN_COLOUR = Color3.FromHexString("#6cb446");
const CLOSED_COLOUR = Color3.FromHexString("#d8203a");

/** The cells of a grid drawn on the board: every open cell's outline, faintly, and the cells the battle lights up, filled. */
export class CellOverlay {
  private readonly scene: Scene;
  private readonly material: StandardMaterial;
  private grid: LinesMesh | null = null;
  private fills: InstanceBatch | null = null;
  private shownSpace: GridSpace | null = null;

  constructor(scene: Scene) {
    this.scene = scene;
    this.material = new StandardMaterial("lit cells", scene);
    this.material.disableLighting = true;
    this.material.diffuseColor = Color3.Black();
    // Each instance's colour multiplies this.
    this.material.emissiveColor = Color3.White();
    this.material.alpha = FILL_ALPHA;
    this.material.backFaceCulling = false;
  }

  draw(space: GridSpace, highlights: TacticalHighlights): void {
    if (space !== this.shownSpace) this.show(space);
    const fills = this.fills as InstanceBatch;
    fills.begin();
    // A cell is filled once, by the first that lights it: the ground shows only where nothing else does.
    const filled = new Set<string>();
    const fill = (cells: readonly Point[], colour: Color3) => {
      for (const cell of cells) {
        const key = keyOf(cell);
        if (filled.has(key)) continue;
        filled.add(key);
        fills.add(Matrix.Translation(cell.x, FILL_LIFT, cell.z), colour);
      }
    };
    fill(highlights.zone, ZONE_COLOUR);
    fill(highlights.walks, WALK_COLOUR);
    fill(highlights.targets, TARGET_COLOUR);
    fill(highlights.acting ? [highlights.acting] : [], ACTING_COLOUR);
    fill(highlights.closed, CLOSED_COLOUR);
    fill(highlights.open, OPEN_COLOUR);
    fills.finish();
  }

  dispose(): void {
    this.grid?.dispose();
    this.fills?.mesh.dispose();
    this.material.dispose();
  }

  /** Draws a new grid: its outlines, and the shape its lit cells are filled with. */
  private show(space: GridSpace): void {
    this.shownSpace = space;
    this.grid?.dispose();
    this.fills?.mesh.dispose();
    const lines = space.cells.map((cell) => {
      const corners = space.outline(cell).map((corner) => new Vector3(corner.x, GRID_LIFT, corner.z));
      return [...corners, corners[0] as Vector3];
    });
    this.grid = MeshBuilder.CreateLineSystem("grid", { lines }, this.scene);
    this.grid.color = Color3.FromHexString(LINES.colour);
    this.grid.alpha = LINES.alpha;
    this.grid.isPickable = false;
    const first = space.cells[0];
    this.fills = new InstanceBatch(this.cellShape(first ? space.outline(first).map((corner) => ({ x: corner.x - first.x, z: corner.z - first.z })) : []), { colours: true, settings: false });
  }

  /** A flat fan of triangles over a cell's corners, round its centre, shrunk to leave a seam. */
  private cellShape(corners: readonly Point[]): Mesh {
    const mesh = new Mesh("lit cell", this.scene);
    const positions = [0, 0, 0, ...corners.flatMap((corner) => [corner.x * FILL_SHARE, 0, corner.z * FILL_SHARE])];
    const indices = corners.flatMap((_, index) => [0, 1 + ((index + 1) % corners.length), 1 + index]);
    const data = new VertexData();
    data.positions = positions;
    data.indices = indices;
    data.normals = positions.map((_, index) => (index % 3 === 1 ? 1 : 0));
    data.applyToMesh(mesh);
    mesh.material = this.material;
    mesh.isPickable = false;
    mesh.isVisible = false;
    return mesh;
  }
}
