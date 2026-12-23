import { Color4, Mesh, VertexData } from "@babylonjs/core";
import type { Scene, ShaderMaterial } from "@babylonjs/core";
import type { TacticalHighlights } from "../../../../application/battle/tactics/tacticalBattle";
import type { Board } from "../../../../domain/battle/board";
import type { Soil } from "../../../../domain/model/battlefield";
import type { GridSpace } from "../../../../domain/battle/ports/gridSpace";
import type { Point } from "../../../../domain/battle/point";
import { contains } from "../../../../domain/battle/point";
import { fraction } from "../shapeBuilder";
import type { CellLattice, LatticeCell } from "./cellLattice";
import { keyOf, latticeOf } from "./cellLattice";
import type { PixelMaterials } from "./pixelMaterials";
import { TEXELS_PER_METRE } from "./pixelMaterials";
import { alphaOf, KIND, LIGHT_GLSL, OKLAB_GLSL, SHINES_BELOW, SOLID_VERTEX, tonesGlsl } from "./pixelShaders";
import { TILE_SIZE } from "./pixelTile";
import type { Cover } from "./pixelTiles";
import { CLIFF_TILES, COVERS } from "./pixelTiles";

/** The ground goes on this many cells past the grid: a whole ring, then a ragged one that keeps this share of its cells. */
const CELLS_PAST = 2;
const RAGGED_SHARE = 0.45;
/** How light the ground past the grid is, of what it would be on it. */
const PAST_DARK = 0.8;
/** How deep the slab of ground is, in metres. */
const SLAB_DEPTH = 2.6;
/** How far the ground's cover hangs over the slab's side, in texels: at least, and by how much more. */
const DRIP = { least: 3, more: 5 };
/** Ground with buildings this near, in metres, is worn to bare earth. */
const WORN_NEAR = 0.7;
/** Patches of another cover: how wide, in metres, and what share of the ground they take. */
const PATCH_SIZE = 5;

/** What each terrain's cover is made of: its main ground, the patches in it, how much of it they take, and what lies under it. */
interface GroundMix {
  readonly main: Cover;
  readonly patch: Cover;
  readonly patches: number;
  readonly under: keyof typeof CLIFF_TILES;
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
};
/** Grounds that people and wheels wear down to bare earth round a house. */
const WORN: ReadonlySet<Soil> = new Set(["grass", "earth"]);
/** The ground a kind of surface laid on the board, such as a road, is covered with. */
const SURFACE_COVERS: Readonly<Record<string, Cover>> = { road: "cobble" };

/** How a cell is lit, by its place in this list: not at all, where to set fighters down, where to walk, whom to strike, who acts. */
const LIT_COLOURS = ["#000000", "#e0a43a", "#6f9cf0", "#f0482c", "#fff2c0"] as const;
const LIT = { none: 0, zone: 1, walk: 2, target: 3, acting: 4 } as const;

const CELL_VERTEX = SOLID_VERTEX.replace("varying vec2 vUv;", "varying vec2 vUv;\nattribute vec4 cell;\nvarying vec4 vCell;").replace("vUv = uv;", "vUv = uv;\n  vCell = cell;");

/**
 * A cell's top: its cover, a thin dark line along its edges where the grid is, and its light: a tint and a bright
 * border. The ground past the grid lies darker, with no lines, so it shows where fighters can't go.
 */
const CELL_FRAGMENT = `
varying vec3 vAt; varying vec3 vNormal; varying vec2 vUv; varying vec4 vCell;
uniform sampler2D covers;
uniform vec4 lit[${LIT_COLOURS.length}];
uniform float across;
${OKLAB_GLSL}
${LIGHT_GLSL}
void main() {
  ivec2 texel = ivec2(floor(vAt.xz * ${TEXELS_PER_METRE.toFixed(1)}));
  int cover = int(vCell.x + 0.5);
  int state = int(vCell.y + 0.5);
  vec4 own = texelFetch(covers, (texel & ${TILE_SIZE - 1}) + ivec2(cover * ${TILE_SIZE}, 0), 0);
  float checker = float((texel.x + texel.y) & 1) - 0.5;
  vec3 lab = own.a < ${SHINES_BELOW} ? shining(toLab(own.rgb), vAt) : underNight(toLab(own.rgb), lampSteps(vAt, checker));
  // vUv.x runs from 0 in the cell's middle to 1 on its edge: how many art pixels are left to it.
  float left = (1.0 - vUv.x) / max(length(vec2(dFdx(vUv.x), dFdy(vUv.x))), 0.00001) / across;
  if (state > 0) {
    vec3 glow = toLab(lit[state].rgb);
    lab = mix(lab, glow, state == 4 ? 0.42 : 0.26);
    if (left < 2.0 && left >= 1.0) lab = mix(lab, glow, 0.75);
  }
  // Two cells of the grid share a line, half in each; a side with none beyond it has the whole line to itself.
  bool open = ((int(vCell.w + 0.5) >> int(vUv.y + 0.5)) & 1) == 1;
  if (vCell.z < 0.5 && left < (open ? 1.05 : 0.55)) lab = vec3(lab.x * 0.76, lab.yz * 0.9);
  if (vCell.z > 0.5) lab = vec3(lab.x * ${PAST_DARK}, lab.yz * 0.85);
  gl_FragColor = vec4(fromLab(lab), ${alphaOf(KIND.ground)});
}`;

/** The slab's side: layers of earth or rock, the cover hanging ragged over its edge. */
const CLIFF_FRAGMENT = `
varying vec3 vAt; varying vec3 vNormal; varying vec2 vUv;
uniform sampler2D tile, covers;
${OKLAB_GLSL}
${LIGHT_GLSL}
${tonesGlsl([[-2, -0.1, 0.004, -0.02], [-0.1, -0.05, 0.002, -0.01], [0.36, 0, 0, 0]])}
void main() {
  ivec2 texel = ivec2(floor(vec2(vUv.x, -vAt.y) * ${TEXELS_PER_METRE.toFixed(1)}));
  int column = texel.x * 7919 ^ (texel.x >> 2) * 104729;
  int drip = ${DRIP.least} + ((column >> 3) & 1023) % ${DRIP.more};
  int cover = int(vUv.y + 0.5);
  vec3 lab = toLab(texel.y < drip ? texelFetch(covers, (texel & ${TILE_SIZE - 1}) + ivec2(cover * ${TILE_SIZE}, 0), 0).rgb : texelFetch(tile, texel & ${TILE_SIZE - 1}, 0).rgb);
  if (texel.y < drip) lab = vec3(lab.x * ${PAST_DARK}, lab.yz * 0.85);
  if (texel.y == drip) lab.x *= 0.7;
  lab += toneOf(dot(normalize(vNormal), sun));
  // The slab sinks into the dark below.
  lab.x *= 1.0 - 0.14 * floor(max(-vAt.y - 0.5, 0.0) / 0.45);
  gl_FragColor = vec4(fromLab(underNight(lab, 0.0)), ${alphaOf(KIND.cliff)});
}`;

/** Which ground covers a cell of this board. */
export function coverOf(cell: LatticeCell, board: Board): Cover {
  const mix = MIXES[board.soil];
  const surface = board.surfaces.find(({ area }) => contains(area, cell.at));
  const laid = surface ? SURFACE_COVERS[surface.kind] : undefined;
  if (laid) return laid;
  if (WORN.has(board.soil) && board.obstacles.some(({ area, blocksMovement, height }) => blocksMovement && height > 2.5 && area.x1 - area.x0 > 2 && nearTo(area, cell.at))) return "earth";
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

/** The board as a slab of ground cut along its cells, drawn in one go, its cells lit one by one. */
export class PixelGround {
  private readonly scene: Scene;
  private readonly materials: PixelMaterials;
  private readonly top: ShaderMaterial;
  private meshes: Mesh[] = [];
  private data = new Float32Array(0);
  private places = new Map<string, number>();
  private lit: number[] = [];

  constructor(scene: Scene, materials: PixelMaterials) {
    this.scene = scene;
    this.materials = materials;
    this.top = materials.keep("cells", { vertexSource: CELL_VERTEX, fragmentSource: CELL_FRAGMENT }, { attributes: ["cell"], uniforms: ["lit", "across"], samplers: ["covers"] });
    this.top.setTexture("covers", materials.covers());
    this.top.setArray4("lit", LIT_COLOURS.flatMap((colour) => Color4.FromHexString(`${colour}ff`).asArray()));
  }

  get drawn(): readonly Mesh[] {
    return this.meshes;
  }

  /** How many points lie along an art pixel's side, so lines come out a pixel wide. */
  set pointsAcross(points: number) {
    this.top.setFloat("across", points);
  }

  show(board: Board, space: GridSpace): void {
    this.clear();
    const lattice = latticeOf(space, CELLS_PAST, (cell) => cell.past === 1 || fraction(Math.round(cell.at.x * 97) * 31 + Math.round(cell.at.z * 89)) < RAGGED_SHARE);
    this.meshes = [this.cells(lattice, board), this.cliff(lattice, board)];
  }

  /** Lights these cells, and puts out the rest. */
  light(highlights: TacticalHighlights): void {
    const before = this.lit;
    this.lit = [];
    for (const place of before) this.data[place * 4 + 1] = LIT.none;
    const light = (cells: readonly Point[], state: number) => {
      for (const cell of cells) {
        const place = this.places.get(keyOf(cell));
        if (place === undefined) continue;
        this.data[place * 4 + 1] = state;
        this.lit.push(place);
      }
    };
    light(highlights.zone, LIT.zone);
    light(highlights.walks, LIT.walk);
    light(highlights.targets, LIT.target);
    if (highlights.acting) light([highlights.acting], LIT.acting);
    if (before.length > 0 || this.lit.length > 0) this.meshes[0]?.thinInstanceBufferUpdated("cell");
  }

  dispose(): void {
    this.clear();
  }

  private clear(): void {
    for (const mesh of this.meshes) mesh.dispose();
    this.meshes = [];
    this.lit = [];
  }

  /** Every cell's top: one shape, an instance for each. */
  private cells({ cells, corners }: CellLattice, board: Board): Mesh {
    // A triangle of its own for each side, so each point knows which side it lies by.
    const sides = corners.map((corner, side) => ({ corner, next: corners[(side + 1) % corners.length] as Point, side }));
    const mesh = this.mesh("cells", {
      positions: sides.flatMap(({ corner, next }) => [0, 0, 0, next.x, 0, next.z, corner.x, 0, corner.z]),
      normals: sides.flatMap(() => [0, 1, 0, 0, 1, 0, 0, 1, 0]),
      uvs: sides.flatMap(({ side }) => [0, side, 1, side, 1, side]),
      indices: sides.flatMap(({ side }) => [side * 3, side * 3 + 1, side * 3 + 2]),
    });
    mesh.material = this.top;
    const matrices = new Float32Array(cells.length * 16);
    this.data = new Float32Array(cells.length * 4);
    this.places = new Map(cells.map((cell, place) => [keyOf(cell.at), place]));
    cells.forEach((cell, place) => {
      matrices.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, cell.at.x, 0, cell.at.z, 1], place * 16);
      this.data.set([COVERS.indexOf(coverOf(cell, board)), LIT.none, cell.past, cell.open], place * 4);
    });
    mesh.thinInstanceSetBuffer("matrix", matrices, 16, true);
    mesh.thinInstanceSetBuffer("cell", this.data, 4, false);
    return mesh;
  }

  /** The slab's sides, along every edge with no cell beyond it; each keeps the cover of its cell in its second texture coordinate. */
  private cliff({ rim }: CellLattice, board: Board): Mesh {
    const shape = { positions: [] as number[], normals: [] as number[], uvs: [] as number[], indices: [] as number[] };
    let along = 0;
    for (const { from, to, cell } of rim) {
      const length = Math.hypot(to.x - from.x, to.z - from.z);
      const out = { x: (from.x + to.x) / 2 - cell.at.x, z: (from.z + to.z) / 2 - cell.at.z };
      const cover = COVERS.indexOf(coverOf(cell, board));
      const first = shape.positions.length / 3;
      for (const [corner, u, y] of [[from, along, 0], [to, along + length, 0], [to, along + length, -SLAB_DEPTH], [from, along, -SLAB_DEPTH]] as const) {
        shape.positions.push(corner.x, y, corner.z);
        shape.normals.push(out.x, 0, out.z);
        shape.uvs.push(u, cover);
      }
      shape.indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
      along += length;
    }
    const mesh = this.mesh("cliff", shape);
    const under = MIXES[board.soil].under;
    const material = this.materials.keep(`cliff ${under}`, { vertexSource: SOLID_VERTEX, fragmentSource: CLIFF_FRAGMENT }, { samplers: ["tile", "covers"] });
    material.setTexture("tile", this.materials.texture(`cliff ${under}`, 1, () => CLIFF_TILES[under]().bytes));
    material.setTexture("covers", this.materials.covers());
    mesh.material = material;
    return mesh;
  }

  private mesh(name: string, shape: { positions: number[]; normals: number[]; uvs: number[]; indices: number[] }): Mesh {
    const mesh = new Mesh(name, this.scene);
    Object.assign(new VertexData(), shape).applyToMesh(mesh);
    mesh.alwaysSelectAsActiveMesh = true;
    mesh.isPickable = false;
    return mesh;
  }
}
