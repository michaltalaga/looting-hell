import type { LinesMesh, Scene } from "@babylonjs/core";
import { Color3, Color4, Mesh, MeshBuilder, StandardMaterial, Vector3, VertexData } from "@babylonjs/core";
import type { BoardHighlights, WatchedCells } from "../../../application/view/battle/boardHighlights";
import type { BoardCells } from "../../../application/view/battle/boardPicture";
import type { Point } from "../../../domain/battle/point";
import { heightOf } from "../../../domain/battle/point";
import { Matrix as Place } from "../../space/matrix";
import { ENEMY_LIGHT, WAY_OUT_LIGHT } from "../footLight";
import { keyOf, patchOf, waysOver } from "../ground/cellLattice";
import { lyingOn } from "../ground/leaning";
import type { LitKind } from "../marks/litCells";
import { LIT_CELLS } from "../marks/litCells";
import type { StoreysInView } from "../storeysInView";
import { InstanceBatch } from "./instanceBatch";

/** How far above the ground the grid and its lit cells sit, so the ground never covers them, in metres. */
const GRID_LIFT = 0.025;
const FILL_LIFT = 0.035;
/** A lit cell's fill as a share of its cell, leaving a dark seam between neighbours. */
const FILL_SHARE = 0.9;
/** The lines of the grid, drawn over the ground: dark ones, as the pixel looks draw them. */
const LINES = { colour: "#1a120a", alpha: 0.34 };
const FILL_ALPHA = 0.3;
/** The rim round a cell, of this width as a share of it, over whatever lies there. */
const RIM = { share: 0.1, alpha: 0.95, lift: 0.045 };
/** The ground that guards watch is tinted whole in the enemy's colour, with no seams, more where they see than where they only hear, inside a line of this width as a share of the cell. */
const WATCHED_COLOUR = Color3.FromHexString(ENEMY_LIGHT);
const WATCHED = { seen: 0.2, heard: 0.09, line: 0.75, lineShare: 0.09, lift: 0.028 };
/** How a kind of lit cell is drawn: the colour it is filled with, how much of that is left where it is dimmed so that the ground shows, and whether it has a bright rim. */
interface CellLight {
  readonly colour: string;
  readonly dimmed?: number;
  readonly hasRim?: true;
}

const LIGHTS: Readonly<Record<LitKind, CellLight>> = {
  open: { colour: "#6cb446" },
  closed: { colour: "#d8203a" },
  walk: { colour: "#5c8de8" },
  // It is lit all the way there and not for a moment only.
  wayOut: { colour: WAY_OUT_LIGHT, dimmed: 0.5 },
  acting: { colour: "#fff2c0" },
  target: { colour: "#e8452c" },
  pointedWalk: { colour: "#dbe8ff", dimmed: 0.5, hasRim: true },
  pointedStrike: { colour: "#ff9a80", dimmed: 0.5, hasRim: true },
};
/** The kinds with their lights as drawn: a cell is filled once, by the one that lies over all others there. */
const FROM_ABOVE = LIT_CELLS.map(({ kind, of }) => {
  const { colour, dimmed = 1, hasRim = false } = LIGHTS[kind];
  const bright = Color3.FromHexString(colour);
  return { of, fill: bright.scale(dimmed), rim: hasRim ? bright : null };
}).toReversed();

/** The cells of a grid drawn on the board, of the storey in view: every open cell's outline, faintly, where its lines are to show, and the cells the battle lights up, filled, over the ground that guards watch. */
export class CellOverlay {
  private readonly scene: Scene;
  private readonly material: StandardMaterial;
  private readonly rimMaterial: StandardMaterial;
  private readonly watchedMaterial: StandardMaterial;
  private grid: LinesMesh | null = null;
  private fills: InstanceBatch | null = null;
  private rim: InstanceBatch | null = null;
  private watched: InstanceBatch | null = null;
  private watchedLine: InstanceBatch | null = null;
  /** The watched ground as drawn last: it stays the same one until it changes. */
  private drawnWatched: WatchedCells | null = null;
  /** A cell's corners, measured from its centre. */
  private corners: readonly Point[] = [];
  private shownSpace: BoardCells | null = null;
  private shownStoreys: StoreysInView | null = null;

  constructor(scene: Scene) {
    this.scene = scene;
    this.material = glowing("lit cells", FILL_ALPHA, scene);
    this.rimMaterial = glowing("pointed cell", RIM.alpha, scene);
    this.watchedMaterial = glowing("watched ground", 1, scene);
  }

  draw(space: BoardCells, highlights: BoardHighlights, storeys: StoreysInView): void {
    if (space !== this.shownSpace || storeys !== this.shownStoreys) this.show(space, storeys);
    this.grid?.setEnabled(highlights.hasLines);
    const [fills, rim] = [this.fills, this.rim] as [InstanceBatch, InstanceBatch];
    fills.begin();
    rim.begin();
    const filled = new Set<string>();
    for (const { of, ...light } of FROM_ABOVE) {
      for (const cell of storeys.among(of(highlights))) {
        const key = keyOf(cell);
        if (filled.has(key)) continue;
        filled.add(key);
        const rise = storeys.riseAt(cell);
        fills.add(lyingOn(cell, rise, FILL_LIFT), light.fill);
        if (light.rim) rim.add(lyingOn(cell, rise, RIM.lift), light.rim);
      }
    }
    fills.finish();
    rim.finish();
    this.drawWatched(highlights.watched, storeys);
  }

  dispose(): void {
    this.takeDown();
    this.material.dispose();
    this.rimMaterial.dispose();
    this.watchedMaterial.dispose();
  }

  private drawWatched(watched: WatchedCells, storeys: StoreysInView): void {
    if (watched === this.drawnWatched) return;
    this.drawnWatched = watched;
    const [seen, heard] = [storeys.among(watched.seen), storeys.among(watched.heard)];
    const [ground, line] = [this.watched, this.watchedLine] as [InstanceBatch, InstanceBatch];
    ground.begin();
    line.begin();
    const { r, g, b } = WATCHED_COLOUR;
    const [first] = waysOver(this.corners);
    patchOf([...seen, ...heard], this.corners).forEach(({ at, rim }, index) => {
      const there = lyingOn(at, storeys.riseAt(at), WATCHED.lift);
      ground.add(there, new Color4(r, g, b, index < seen.length ? WATCHED.seen : WATCHED.heard));
      waysOver(this.corners).forEach((way, side) => {
        if (((rim >> side) & 1) === 1) line.add(Place.RotationY(headingOf(way) - headingOf(first as Point)).multiply(there), new Color4(r, g, b, WATCHED.line));
      });
    });
    ground.finish();
    line.finish();
  }

  private takeDown(): void {
    this.drawnWatched = null;
    this.grid?.dispose();
    for (const batch of [this.fills, this.rim, this.watched, this.watchedLine]) batch?.mesh.dispose();
  }

  /** Draws a new grid: its outlines, and the shapes its lit cells are filled and rimmed with. */
  private show(space: BoardCells, storeys: StoreysInView): void {
    this.shownSpace = space;
    this.shownStoreys = storeys;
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
    this.corners = corners;
    // Shrunk to leave a seam: a fill reaches in to the cell's middle, the rim only a little way.
    this.fills = new InstanceBatch(this.band("lit cell", corners, 0, FILL_SHARE, this.material), { colours: true, settings: false });
    this.rim = new InstanceBatch(this.band("pointed cell", corners, FILL_SHARE - RIM.share, FILL_SHARE, this.rimMaterial), { colours: true, settings: false });
    this.watched = this.faint(this.band("watched ground", corners, 0, 1, this.watchedMaterial));
    this.watchedLine = this.faint(this.band("watched line", corners, 1 - WATCHED.lineShare, 1, this.watchedMaterial, 1));
  }

  /** What each instance of this shape says itself how faint it is. */
  private faint(mesh: Mesh): InstanceBatch {
    mesh.hasVertexAlpha = true;
    return new InstanceBatch(mesh, { colours: true, settings: false });
  }

  /** A flat band round a cell's middle that follows its corners, from this share of the way out to them to that, along all of its sides or the first few. */
  private band(name: string, corners: readonly Point[], from: number, to: number, material: StandardMaterial, sides = corners.length): Mesh {
    const mesh = new Mesh(name, this.scene);
    const positions = [from, to].flatMap((share) => corners.flatMap((corner) => [corner.x * share, 0, corner.z * share]));
    const count = corners.length;
    const indices = corners.slice(0, sides).flatMap((_, corner) => {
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

/** Which way a direction points, as an angle that `Matrix.RotationY` turns by. */
const headingOf = ({ x, z }: Point): number => Math.atan2(x, z);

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
