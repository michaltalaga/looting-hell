import { Color4, Mesh, VertexData } from "@babylonjs/core";
import type { Scene, ShaderMaterial } from "@babylonjs/core";
import type { TacticalHighlights } from "../../../../application/battle/tactics/tacticalBattle";
import type { Board } from "../../../../domain/battle/board";
import type { GridSpace } from "../../../../domain/battle/ports/gridSpace";
import type { PropDefinition } from "../../../../domain/model/battlefield";
import type { CellLattice, LatticeCell } from "../cellLattice";
import { coverOf, COVERS, PAST_DARK, SLAB_DEPTH, slabLattice, underOf } from "../groundCover";
import { boardLiquids, streamsOver } from "../liquid/boardLiquids";
import { LiquidView } from "../liquid/liquidView";
import { PixelCells } from "./pixelCells";
import type { PixelMaterials } from "./pixelMaterials";
import { TEXELS_PER_METRE } from "./pixelMaterials";
import { alphaOf, KIND, LIGHT_GLSL, OKLAB_GLSL, SHINES_BELOW, SOLID_VERTEX, tonesGlsl } from "./pixelShaders";
import { TILE_SIZE } from "./pixelTile";
import { CLIFF_TILES } from "./pixelTiles";

/** How far the ground's cover hangs over the slab's side, in texels: at least, and by how much more. */
const DRIP = { least: 3, more: 5 };
/** The colour a cell is lit in, in the order of `LIT`. */
const LIT_COLOURS = ["#000000", "#e0a43a", "#6f9cf0", "#f0482c", "#fff2c0", "#7ec850", "#c01830"] as const;
/** The light of a cell under water lies this far over the ground, in metres, so it shows on top of the water. */
const OVER_LIQUID = 0.016;
/** Water no deeper than this, in metres, can be waded: the grid's lines show through it. */
const WADED = 0.3;

const CELL_VERTEX = SOLID_VERTEX.replace("varying vec2 vUv;", "varying vec2 vUv;\nattribute vec4 cell;\nvarying vec4 vCell;").replace("vUv = uv;", "vUv = uv;\n  vCell = cell;");

/** `leftToEdge()`: how many art pixels are left to the cell's edge; vUv.x runs from 0 in its middle to 1 there. */
const EDGE_GLSL = `
uniform float across;
float leftToEdge() { return (1.0 - vUv.x) / max(length(vec2(dFdx(vUv.x), dFdy(vUv.x))), 0.00001) / across; }`;

/**
 * A cell's top: its cover, a thin dark line along its edges where the grid is, and its light: a tint and a bright
 * border. The ground past the grid lies darker, with no lines, so it shows where fighters can't go.
 */
const CELL_FRAGMENT = `
varying vec3 vAt; varying vec3 vNormal; varying vec2 vUv; varying vec4 vCell;
uniform sampler2D covers;
uniform vec4 lit[${LIT_COLOURS.length}];
${EDGE_GLSL}
${OKLAB_GLSL}
${LIGHT_GLSL}
void main() {
  ivec2 texel = ivec2(floor(vAt.xz * ${TEXELS_PER_METRE.toFixed(1)}));
  int cover = int(vCell.x + 0.5);
  int state = int(vCell.y + 0.5);
  vec4 own = texelFetch(covers, (texel & ${TILE_SIZE - 1}) + ivec2(cover * ${TILE_SIZE}, 0), 0);
  float checker = float((texel.x + texel.y) & 1) - 0.5;
  vec3 lab = own.a < ${SHINES_BELOW} ? shining(toLab(own.rgb), vAt) : underNight(toLab(own.rgb), lampSteps(vAt, checker));
  float left = leftToEdge();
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

/** What shows of a cell on the water that covers it: its light, the same border and the tint as points here and there, and where it can be waded the grid's lines, broken. */
const WET_CELL_FRAGMENT = `
varying vec3 vAt; varying vec3 vNormal; varying vec2 vUv; varying vec4 vCell;
uniform vec4 lit[${LIT_COLOURS.length}];
${EDGE_GLSL}
void main() {
  int state = int(vCell.y + 0.5);
  float left = leftToEdge();
  ivec2 texel = ivec2(floor(vAt.xz * ${TEXELS_PER_METRE.toFixed(1)}));
  if (state == 0) {
    if (vCell.x < 0.5 || vCell.z > 0.5 || left >= 0.55 || ((texel.x + texel.y) & 3) == 0) discard;
    gl_FragColor = vec4(0.08, 0.05, 0.07, ${alphaOf(KIND.ground)});
    return;
  }
  bool border = left < 2.0 && left >= 1.0;
  if (!border && ((texel.x + texel.y) & 1) + (texel.x & 1) != 0) discard;
  gl_FragColor = vec4(lit[state].rgb * (border ? 0.9 : 0.8), ${alphaOf(KIND.ground)});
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

/** The board as a slab of ground cut along its cells, drawn in one go, its cells lit one by one. */
export class PixelGround {
  private readonly scene: Scene;
  private readonly materials: PixelMaterials;
  private readonly top: ShaderMaterial;
  private readonly wet: ShaderMaterial;
  private readonly liquids: LiquidView;
  /** The cells' tops, and the light of those under water. */
  private cells: PixelCells[] = [];
  private side: Mesh | null = null;

  constructor(scene: Scene, materials: PixelMaterials) {
    this.scene = scene;
    this.materials = materials;
    this.liquids = new LiquidView(scene, (kind) => materials.liquid(kind));
    this.top = materials.keep("cells", { vertexSource: CELL_VERTEX, fragmentSource: CELL_FRAGMENT }, { attributes: ["cell"], uniforms: ["lit", "across"], samplers: ["covers"] });
    this.top.setTexture("covers", materials.covers());
    this.wet = materials.keep("wet cells", { vertexSource: CELL_VERTEX, fragmentSource: WET_CELL_FRAGMENT }, { attributes: ["cell"], uniforms: ["lit", "across"] });
    for (const material of [this.top, this.wet]) material.setArray4("lit", LIT_COLOURS.flatMap((colour) => Color4.FromHexString(`${colour}ff`).asArray()));
  }

  get drawn(): readonly Mesh[] {
    return [...this.cells.map(({ mesh }) => mesh), ...(this.side ? [this.side] : []), ...this.liquids.drawn];
  }

  /** How many points lie along an art pixel's side, so lines come out a pixel wide. */
  set pointsAcross(points: number) {
    for (const material of [this.top, this.wet]) material.setFloat("across", points);
  }

  show(board: Board, space: GridSpace, props: readonly PropDefinition[]): void {
    this.dispose();
    const lattice = slabLattice(space, streamsOver(board.pieces, props));
    const liquids = boardLiquids(board.pieces, props, lattice);
    const wetted = new Map([...liquids.values()].flatMap((sheet) => [...sheet.wetted]));
    this.side = this.cliff(lattice, board);
    this.liquids.show(liquids);
    const coverAt = (cell: LatticeCell) => COVERS.indexOf(coverOf(cell, board));
    this.cells = [new PixelCells("cells", this.scene, this.top, lattice.cells, lattice.corners, coverAt)];
    if (wetted.size > 0) this.cells.push(new PixelCells("wet cells", this.scene, this.wet, [...wetted.keys()], lattice.corners, (cell) => ((wetted.get(cell) as number) < WADED ? 1 : 0), OVER_LIQUID));
  }

  /** Lights these cells, and puts out the rest. */
  light(highlights: TacticalHighlights): void {
    for (const cells of this.cells) cells.light(highlights);
  }

  dispose(): void {
    for (const cells of this.cells.splice(0)) cells.dispose();
    this.side?.dispose();
    this.side = null;
    this.liquids.dispose();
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
    const mesh = new Mesh("cliff", this.scene);
    Object.assign(new VertexData(), shape).applyToMesh(mesh);
    mesh.alwaysSelectAsActiveMesh = true;
    mesh.isPickable = false;
    const under = underOf(board);
    const material = this.materials.keep(`cliff ${under}`, { vertexSource: SOLID_VERTEX, fragmentSource: CLIFF_FRAGMENT }, { samplers: ["tile", "covers"] });
    material.setTexture("tile", this.materials.texture(`cliff ${under}`, 1, () => CLIFF_TILES[under]().bytes));
    material.setTexture("covers", this.materials.covers());
    mesh.material = material;
    return mesh;
  }
}
