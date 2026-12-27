import { Color3, Mesh, MeshBuilder, StandardMaterial, Vector3, VertexData } from "@babylonjs/core";
import type { LinesMesh, Scene } from "@babylonjs/core";
import type { PointedCell, TacticalHighlights } from "../../../application/battle/tactics/tacticalBattle";
import type { GridSpace } from "../../../domain/battle/ports/gridSpace";
import type { Level } from "../../../domain/battle/storeys";
import type { Point } from "../../../domain/battle/point";
import { heightOf } from "../../../domain/battle/point";
import type { StoreysInView } from "../storeysInView";
import { keyOf } from "./cellLattice";
import { InstanceBatch } from "./instanceBatch";
import { lyingOn } from "./leaning";

/** How far above the ground the grid and its lit cells sit, so the ground never covers them, in metres. */
const GRID_LIFT = 0.025;
const FILL_LIFT = 0.035;
/** A lit cell's fill as a share of its cell, leaving a dark seam between neighbours. */
const FILL_SHARE = 0.9;
/** The lines of the grid, drawn over the ground: dark ones, as the pixel looks draw them. */
const LINES = { colour: "#1a120a", alpha: 0.34 };
const FILL_ALPHA = 0.3;
/** The cell pointed at has a bright rim, of this width as a share of the cell, over whatever lies there; its fill is this much darker, so that the ground shows. */
const RIM = { share: 0.1, alpha: 0.95, lift: 0.045 };
const POINTED_FILL = 0.5;
/** What each kind of lit cell is filled with: where to walk, whom to strike, who acts, and, looking the ground over, what is free to walk on and what is closed. */
const WALK_COLOUR = Color3.FromHexString("#5c8de8");
const TARGET_COLOUR = Color3.FromHexString("#e8452c");
const ACTING_COLOUR = Color3.FromHexString("#fff2c0");
const OPEN_COLOUR = Color3.FromHexString("#6cb446");
const CLOSED_COLOUR = Color3.FromHexString("#d8203a");
/** What the cell pointed at is lit in, by what a click there does. */
const POINTED_COLOURS: Readonly<Record<PointedCell["does"], Color3>> = { walk: Color3.FromHexString("#dbe8ff"), strike: Color3.FromHexString("#ff9a80") };

/** The cells of a grid drawn on the board, of the storey in view: every open cell's outline, faintly, where its lines are to show, and the cells the battle lights up, filled. */
export class CellOverlay {
  private readonly scene: Scene;
  private readonly material: StandardMaterial;
  private readonly rimMaterial: StandardMaterial;
  private grid: LinesMesh | null = null;
  private fills: InstanceBatch | null = null;
  private rim: InstanceBatch | null = null;
  private shownSpace: GridSpace | null = null;
  private shownLevel: Level = 0;

  constructor(scene: Scene) {
    this.scene = scene;
    this.material = glowing("lit cells", FILL_ALPHA, scene);
    this.rimMaterial = glowing("pointed cell", RIM.alpha, scene);
  }

  draw(space: GridSpace, highlights: TacticalHighlights, storeys: StoreysInView): void {
    if (space !== this.shownSpace || storeys.level !== this.shownLevel) this.show(space, storeys);
    this.grid?.setEnabled(highlights.hasLines);
    const [fills, rim] = [this.fills, this.rim] as [InstanceBatch, InstanceBatch];
    fills.begin();
    rim.begin();
    // A cell is filled once, by the first that lights it: the ground shows only where nothing else does.
    const filled = new Set<string>();
    const fill = (cells: readonly Point[], colour: Color3) => {
      for (const cell of storeys.among(cells)) {
        const key = keyOf(cell);
        if (filled.has(key)) continue;
        filled.add(key);
        fills.add(lyingOn(cell, storeys.riseAt(cell), FILL_LIFT), colour);
      }
    };
    const { pointed } = highlights;
    if (pointed && storeys.shows(pointed.at)) {
      const colour = POINTED_COLOURS[pointed.does];
      fill([pointed.at], colour.scale(POINTED_FILL));
      rim.add(lyingOn(pointed.at, storeys.riseAt(pointed.at), RIM.lift), colour);
    }
    fill(highlights.walks, WALK_COLOUR);
    fill(highlights.targets, TARGET_COLOUR);
    fill(highlights.acting ? [highlights.acting] : [], ACTING_COLOUR);
    fill(highlights.closed, CLOSED_COLOUR);
    fill(highlights.open, OPEN_COLOUR);
    fills.finish();
    rim.finish();
  }

  dispose(): void {
    this.takeDown();
    this.material.dispose();
    this.rimMaterial.dispose();
  }

  private takeDown(): void {
    this.grid?.dispose();
    for (const batch of [this.fills, this.rim]) batch?.mesh.dispose();
  }

  /** Draws a new grid: its outlines, and the shapes its lit cells are filled and rimmed with. */
  private show(space: GridSpace, storeys: StoreysInView): void {
    this.shownSpace = space;
    this.shownLevel = storeys.level;
    this.takeDown();
    const lines = storeys.among(space.cells).map((cell) => {
      const corners = space.outline(cell).map((corner) => new Vector3(corner.x, heightOf(corner) + GRID_LIFT, corner.z));
      return [...corners, corners[0] as Vector3];
    });
    this.grid = MeshBuilder.CreateLineSystem("grid", { lines }, this.scene);
    this.grid.color = Color3.FromHexString(LINES.colour);
    this.grid.alpha = LINES.alpha;
    this.grid.isPickable = false;
    const first = space.cells[0];
    const corners = first ? space.outline(first).map((corner) => ({ x: corner.x - first.x, z: corner.z - first.z })) : [];
    // Shrunk to leave a seam: a fill reaches in to the cell's middle, the rim only a little way.
    this.fills = new InstanceBatch(this.band("lit cell", corners, 0, FILL_SHARE, this.material), { colours: true, settings: false });
    this.rim = new InstanceBatch(this.band("pointed cell", corners, FILL_SHARE - RIM.share, FILL_SHARE, this.rimMaterial), { colours: true, settings: false });
  }

  /** A flat band round a cell's middle that follows its corners, from this share of the way out to them to that. */
  private band(name: string, corners: readonly Point[], from: number, to: number, material: StandardMaterial): Mesh {
    const mesh = new Mesh(name, this.scene);
    const positions = [from, to].flatMap((share) => corners.flatMap((corner) => [corner.x * share, 0, corner.z * share]));
    const count = corners.length;
    const indices = corners.flatMap((_, corner) => {
      const next = (corner + 1) % count;
      const outside = [corner, count + next, count + corner];
      return from === 0 ? outside : [...outside, corner, next, count + next];
    });
    const data = new VertexData();
    data.positions = positions;
    data.indices = indices;
    data.normals = positions.map((_, index) => (index % 3 === 1 ? 1 : 0));
    data.applyToMesh(mesh);
    mesh.material = material;
    mesh.isPickable = false;
    mesh.isVisible = false;
    return mesh;
  }
}

/** A material that shines by itself, in the colour of each instance. */
function glowing(name: string, alpha: number, scene: Scene): StandardMaterial {
  const material = new StandardMaterial(name, scene);
  material.disableLighting = true;
  material.diffuseColor = Color3.Black();
  // Each instance's colour multiplies this.
  material.emissiveColor = Color3.White();
  material.alpha = alpha;
  material.backFaceCulling = false;
  return material;
}
