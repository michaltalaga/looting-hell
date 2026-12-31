import type { Scene, ShaderMaterial } from "@babylonjs/core";
import { Color4, Mesh, VertexData } from "@babylonjs/core";
import type { BoardHighlights } from "../../../../application/view/battle/boardHighlights";
import type { BoardCells, BoardPicture } from "../../../../application/view/battle/boardPicture";
import type { Point } from "../../../../domain/battle/point";
import { heightOf } from "../../../../domain/battle/point";
import { levelOf } from "../../../../domain/battle/storeys";
import type { PropLook } from "../../../../domain/model/scenery";
import { ENEMY_LIGHT, WAY_OUT_LIGHT } from "../../footLight";
import type { CellLattice, LatticeCell } from "../../ground/cellLattice";
import { coverOf, COVERS, PAST_DARK, SLAB_DEPTH, slabLattice, underOf } from "../../ground/groundCover";
import { FLOOR_COVER, floorsDrawnFor, floorUnder } from "../../ground/houseFloors";
import type { LitKind } from "../../marks/litCells";
import { LIT_CELLS } from "../../marks/litCells";
import type { StoreysInView } from "../../storeysInView";
import type { TilesOf } from "../boardGround";
import { boardLiquids, streamsOver } from "../liquid/boardLiquids";
import { LiquidView } from "../liquid/liquidView";
import { PixelCells, RIM_FROM, WATCHED, WATCHED_FROM } from "./pixelCells";
import type { PixelMaterials } from "./pixelMaterials";
import { TEXELS_PER_METRE } from "./pixelMaterials";
import type { PixelBoardGround, PixelSetting } from "./pixelSetting";
import { alphaOf, KIND, LIGHT_GLSL, LINE_ALPHA, OKLAB_GLSL, SHINES_BELOW, SOLID_VERTEX, tonesGlsl } from "./pixelShaders";
import { TEXELS_GLSL } from "./pixelTexels";
import { CLIFF_TILES } from "./pixelTiles";

/** How far the ground's cover hangs over the slab's side, in texels: at least, and by how much more. */
const DRIP = { least: 3, more: 5 };
/** How a kind of lit cell is drawn: its colour, how much of that is laid over the ground inside it and along its border, and how many art pixels wide that is. */
interface CellLight {
  readonly colour: string;
  readonly inside?: number;
  readonly border?: number;
  readonly wide?: number;
}
const USUAL_LIGHT = { inside: 0.26, border: 0.75, wide: 1 };
/** What the player points at stands out by its border. */
const POINTED = { border: 0.9, wide: 2 };
const LIGHTS: Readonly<Record<LitKind, CellLight>> = {
  open: { colour: "#7ec850" },
  closed: { colour: "#c01830" },
  walk: { colour: "#6f9cf0" },
  wayOut: { colour: WAY_OUT_LIGHT },
  acting: { colour: "#fff2c0", inside: 0.42 },
  target: { colour: "#f0482c" },
  pointedWalk: { colour: "#dbe8ff", ...POINTED },
  pointedStrike: { colour: "#ff9a80", ...POINTED },
};
/** The lights as the shaders have them, by the number a cell has for its own; the first is of one that isn't lit. */
const LIT = [{ colour: "#000000", ...USUAL_LIGHT }, ...LIT_CELLS.map(({ kind }) => ({ ...USUAL_LIGHT, ...LIGHTS[kind] }))];
/** How much of the enemy's colour is laid over the ground that guards see, over what they only hear, and along the line round all of it. */
const WATCHED_LIGHT = { seen: 0.2, heard: 0.09, line: 0.75 } as const;
/** What a cell shows, out of the one number that says all of it: how it is lit, how it is watched, and whether the watched ground ends at the side a point lies by. */
const SHOWN_GLSL = `
uniform vec4 watchedLight;
int litAs(int shown) { return shown & ${(1 << WATCHED_FROM) - 1}; }
int watchedAs(int shown) { return (shown >> ${WATCHED_FROM}) & 3; }
bool onWatchedLine(int shown, int side, float left) { return ((shown >> (${RIM_FROM} + side)) & 1) == 1 && left < 1.5; }
/** How much of the colour of watched ground is its light, on the line round it and inside. */
float shareWatched(int shown, int side, float left) {
  int watched = watchedAs(shown);
  if (watched == 0) return 0.0;
  return onWatchedLine(shown, side, left) ? ${WATCHED_LIGHT.line} : watched == ${WATCHED.seen} ? ${WATCHED_LIGHT.seen} : ${WATCHED_LIGHT.heard};
}
/** What a point adds to its alpha for being of the line round a lit cell or round watched ground. */
float lineAlpha(int shown, int side, float left) { return (litAs(shown) > 0 && onBorder(litAs(shown), left)) || (watchedAs(shown) > 0 && onWatchedLine(shown, side, left)) ? ${LINE_ALPHA} : 0.0; }`;
/** The cells' lights: `lit` has their colours, `laid` how much of each is laid inside, along the border, and how wide that is. It begins an art pixel inside a cell's edge. */
const LIT_GLSL = `
uniform vec4 lit[${LIT.length}];
uniform vec3 laid[${LIT.length}];
bool onBorder(int state, float left) { return left >= 1.0 && left < 1.0 + laid[state].z; }
/** How much of a lit cell's colour is its light. */
float shareLit(int state, float left) { return onBorder(state, left) ? laid[state].y : laid[state].x; }`;
/** The light of a cell under water lies this far over the ground, in metres, so it shows on top of the water. */
const OVER_LIQUID = 0.016;
/** And that of one on a floor so far over the floor. */
const OVER_FLOOR = 0.03;
/** Water no deeper than this, in metres, can be waded: the grid's lines show through it. */
const WADED = 0.3;

const CELL_VERTEX = SOLID_VERTEX.replace("varying vec2 vUv;", "varying vec2 vUv;\nattribute vec4 cell;\nvarying vec4 vCell;").replace("vUv = uv;", "vUv = uv;\n  vCell = cell;");
/** The same, with the floor of a house that a cell may lie on, and a hole that may be in it. */
const FLOORED_VERTEX = CELL_VERTEX.replace("varying vec4 vCell;", "varying vec4 vCell;\nattribute vec4 floorLie, holeLie;\nattribute vec2 floorHalves, holeHalves;\nvarying vec4 vFloorLie, vHoleLie;\nvarying vec2 vFloorHalves, vHoleHalves;")
  .replace("vCell = cell;", "vCell = cell;\n  vFloorLie = floorLie;\n  vFloorHalves = floorHalves;\n  vHoleLie = holeLie;\n  vHoleHalves = holeHalves;");

/** `leftToEdge()`: how many art pixels are left to the cell's edge; vUv.x runs from 0 in its middle to 1 there. */
const EDGE_GLSL = `
float leftToEdge() { return (1.0 - vUv.x) / max(length(vec2(dFdx(vUv.x), dFdy(vUv.x))), 0.00001) / across; }`;

/**
 * A cell's top: its cover, a thin dark line along its edges where the grid is, while its lines show, and its light: a tint and a bright
 * border. The ground past the grid lies darker, with no lines, so it shows where fighters can't go.
 */
const CELL_FRAGMENT = `
varying vec3 vAt; varying vec3 vNormal; varying vec2 vUv; varying vec4 vCell; varying vec4 vFloorLie; varying vec2 vFloorHalves; varying vec4 vHoleLie; varying vec2 vHoleHalves;
uniform sampler2D covers;
uniform float lines;
${TEXELS_GLSL}
${EDGE_GLSL}
${LIT_GLSL}
${SHOWN_GLSL}
${OKLAB_GLSL}
${LIGHT_GLSL}
/** Where this point lies as something has it that is turned so and has its middle there. */
vec2 within(vec4 lie) { return vec2(lie.x * vAt.x - lie.y * vAt.z, lie.y * vAt.x + lie.x * vAt.z) - lie.zw; }
void main() {
  // Stairs lead down here.
  if (all(lessThan(abs(within(vHoleLie)), vHoleHalves))) discard;
  // A house's floor, its boards laid along the house.
  vec2 inHouse = within(vFloorLie);
  bool indoors = all(lessThan(abs(inHouse), vFloorHalves));
  lookAt((indoors ? inHouse : vAt.xz) * ${TEXELS_PER_METRE.toFixed(1)});
  int shown = int(vCell.y + 0.5), side = int(vUv.y + 0.5);
  int state = litAs(shown);
  vec4 own = tileSeen(covers, indoors ? ${COVERS.indexOf(FLOOR_COVER)} : int(vCell.x + 0.5), 0);
  vec3 lab = own.a < ${SHINES_BELOW} ? shining(toLab(own.rgb), vAt) : underNight(toLab(own.rgb), lampSteps(vAt, checkered()));
  float left = leftToEdge();
  lab = mix(lab, toLab(watchedLight.rgb), shareWatched(shown, side, left));
  if (state > 0) lab = mix(lab, toLab(lit[state].rgb), shareLit(state, left));
  // Two cells of the grid share a line, half in each; a side with none beyond it has the whole line to itself.
  bool open = ((int(vCell.w + 0.5) >> side) & 1) == 1;
  if (lines > 0.5 && vCell.z < 0.5 && left < (open ? 1.05 : 0.55)) lab = vec3(lab.x * 0.76, lab.yz * 0.9);
  if (vCell.z > 0.5) lab = vec3(lab.x * ${PAST_DARK}, lab.yz * 0.85);
  gl_FragColor = vec4(fromLab(lab), ${alphaOf(KIND.ground)} + lineAlpha(shown, side, left));
}`;

/** What shows of a cell on the water that covers it: its light, the same border and the tint as points here and there, and where it can be waded the grid's lines, broken. */
const WET_CELL_FRAGMENT = `
varying vec3 vAt; varying vec3 vNormal; varying vec2 vUv; varying vec4 vCell;
uniform float across, lines;
${EDGE_GLSL}
${LIT_GLSL}
${SHOWN_GLSL}
void main() {
  int shown = int(vCell.y + 0.5);
  int state = litAs(shown), watched = watchedAs(shown);
  float left = leftToEdge();
  ivec2 texel = ivec2(floor(vAt.xz * ${TEXELS_PER_METRE.toFixed(1)}));
  if (watched > 0 && (onWatchedLine(shown, int(vUv.y + 0.5), left) || (state == 0 && ((texel.x + texel.y) & 3) == 0 && (watched == ${WATCHED.seen} || (texel.x & 1) == 0)))) {
    gl_FragColor = vec4(watchedLight.rgb * 0.8, ${alphaOf(KIND.ground)} + lineAlpha(shown, int(vUv.y + 0.5), left));
    return;
  }
  if (state == 0) {
    if (lines < 0.5 || vCell.x < 0.5 || vCell.z > 0.5 || left >= 0.55 || ((texel.x + texel.y) & 3) == 0) discard;
    gl_FragColor = vec4(0.08, 0.05, 0.07, ${alphaOf(KIND.ground)});
    return;
  }
  bool border = onBorder(state, left);
  if (!border && ((texel.x + texel.y) & 1) + (texel.x & 1) != 0) discard;
  gl_FragColor = vec4(lit[state].rgb * (border ? 0.9 : 0.8), ${alphaOf(KIND.ground)} + lineAlpha(shown, int(vUv.y + 0.5), left));
}`;

/**
 * What shows of a cell on a floor or stairs, which their own model draws: its light and the grid's lines. It counts as part of
 * the house, whose art pixels take the mean of what they cover, so it is given as large a share of each one's points as it is to colour.
 */
const RAISED_CELL_FRAGMENT = `
varying vec3 vAt; varying vec3 vNormal; varying vec2 vUv; varying vec4 vCell;
uniform float across, lines;
${EDGE_GLSL}
${LIT_GLSL}
${SHOWN_GLSL}
void main() {
  int shown = int(vCell.y + 0.5);
  int state = litAs(shown);
  float left = leftToEdge();
  bool isLine = lines > 0.5 && left < 0.55;
  float share = isLine ? 0.4 : state > 0 ? shareLit(state, left) : shareWatched(shown, int(vUv.y + 0.5), left);
  vec2 point = mod(floor(gl_FragCoord.xy), across);
  if (point.y * across + point.x + 0.5 > share * across * across) discard;
  gl_FragColor = vec4(isLine ? vec3(0.08, 0.05, 0.07) : state > 0 ? lit[state].rgb : watchedLight.rgb, ${alphaOf(KIND.scenery)} + lineAlpha(shown, int(vUv.y + 0.5), left));
}`;

/** The slab's side: layers of earth or rock, the cover hanging ragged over its edge. */
const CLIFF_FRAGMENT = `
varying vec3 vAt; varying vec3 vNormal; varying vec2 vUv;
uniform sampler2D tile, covers;
${TEXELS_GLSL}
${OKLAB_GLSL}
${LIGHT_GLSL}
${tonesGlsl([[-2, -0.1, 0.004, -0.02], [-0.1, -0.05, 0.002, -0.01], [0.36, 0, 0, 0]])}
void main() {
  lookAt(vec2(vUv.x, -vAt.y) * ${TEXELS_PER_METRE.toFixed(1)});
  ivec2 texel = middleTexel();
  int column = texel.x * 7919 ^ (texel.x >> 2) * 104729;
  int drip = ${DRIP.least} + ((column >> 3) & 1023) % ${DRIP.more};
  vec3 lab = toLab(texel.y < drip ? tileSeen(covers, int(vUv.y + 0.5), 0).rgb : tileSeen(tile, 0, 0).rgb);
  if (texel.y < drip) lab = vec3(lab.x * ${PAST_DARK}, lab.yz * 0.85);
  if (texel.y == drip) lab.x *= 0.7;
  lab += toneOf(dot(normalize(vNormal), sun));
  // The slab sinks into the dark below.
  lab.x *= 1.0 - 0.14 * floor(max(-vAt.y - 0.5, 0.0) / 0.45);
  gl_FragColor = vec4(fromLab(underNight(lab, 0.0)), ${alphaOf(KIND.cliff)});
}`;

/** Ground cut along the cells a battle is fought on, or, where it shows none of its own, along these. */
export const pixelSlab = (tilesOf: TilesOf): PixelSetting["ground"] => (scene, materials) => new PixelGround(scene, materials, tilesOf);

/** The board as a slab of ground cut along its cells, drawn in one go, its cells lit one by one. */
export class PixelGround implements PixelBoardGround {
  private readonly scene: Scene;
  private readonly materials: PixelMaterials;
  private readonly tilesOf: TilesOf;
  private readonly top: ShaderMaterial;
  private readonly wet: ShaderMaterial;
  private readonly onFloors: ShaderMaterial;
  private readonly liquids: LiquidView;
  /** The cells' tops, and the light of those under water. */
  private cells: PixelCells[] = [];
  /** What shows of the cells in view on other floors and on stairs, whose own look is their model's. */
  private raised: PixelCells | null = null;
  private corners: readonly Point[] = [];
  private storeys: StoreysInView | null = null;
  private side: Mesh | null = null;

  constructor(scene: Scene, materials: PixelMaterials, tilesOf: TilesOf) {
    this.scene = scene;
    this.materials = materials;
    this.tilesOf = tilesOf;
    this.liquids = new LiquidView(scene, (kind) => materials.liquid(kind));
    this.top = materials.keep("cells", { vertexSource: FLOORED_VERTEX, fragmentSource: CELL_FRAGMENT }, { attributes: ["cell", "floorLie", "floorHalves", "holeLie", "holeHalves"], uniforms: ["lit", "laid", "lines", "watchedLight"], samplers: ["covers"] });
    this.top.setTexture("covers", materials.covers());
    this.wet = materials.keep("wet cells", { vertexSource: CELL_VERTEX, fragmentSource: WET_CELL_FRAGMENT }, { attributes: ["cell"], uniforms: ["lit", "laid", "lines", "watchedLight"] });
    this.onFloors = materials.keep("raised cells", { vertexSource: CELL_VERTEX, fragmentSource: RAISED_CELL_FRAGMENT }, { attributes: ["cell"], uniforms: ["lit", "laid", "lines", "watchedLight"] });
    for (const material of this.shining) {
      material.setArray4("lit", LIT.flatMap(({ colour }) => Color4.FromHexString(`${colour}ff`).asArray()));
      material.setArray3("laid", LIT.flatMap(({ inside, border, wide }) => [inside, border, wide]));
      material.setColor4("watchedLight", Color4.FromHexString(`${ENEMY_LIGHT}ff`));
    }
  }

  get drawn(): readonly Mesh[] {
    return [...this.onGround, ...(this.raised ? [this.raised.mesh] : [])];
  }

  show(board: BoardPicture, space: BoardCells, props: readonly PropLook[]): void {
    this.dispose();
    const lattice = slabLattice(space.isSeamless ? this.tilesOf(board) : space, streamsOver(board.pieces, props));
    const liquids = boardLiquids(board.pieces, props, lattice);
    const wetted = new Map([...liquids.values()].flatMap((sheet) => [...sheet.wetted]));
    this.side = this.cliff(lattice, board);
    this.liquids.show(liquids);
    const floors = floorsDrawnFor(board.houses);
    const holes = board.stairs.filter(({ at }) => levelOf(at) < 0);
    const shows = { coverAt: (cell: LatticeCell) => COVERS.indexOf(coverOf(cell, board)), floorAt: (cell: LatticeCell) => floorUnder(floors, cell, lattice.corners), holeAt: (cell: LatticeCell) => floorUnder(holes, cell, lattice.corners) };
    this.corners = lattice.corners;
    this.cells = [new PixelCells("cells", this.scene, this.top, lattice.cells, lattice.corners, shows)];
    if (wetted.size > 0) this.cells.push(new PixelCells("wet cells", this.scene, this.wet, [...wetted.keys()], lattice.corners, { coverAt: (cell) => ((wetted.get(cell) as number) < WADED ? 1 : 0) }, OVER_LIQUID));
  }

  follow(space: BoardCells, storeys: StoreysInView): boolean {
    if (storeys === this.storeys) return false;
    this.storeys = storeys;
    for (const mesh of this.onGround) mesh.setEnabled(!storeys.isUnderground);
    this.raised?.dispose();
    const cells = space.isSeamless ? [] : storeys.among(space.cells).filter((cell) => heightOf(cell) !== 0).map((at) => ({ at, past: 0, open: 0 }));
    this.raised = cells.length > 0 ? new PixelCells("raised cells", this.scene, this.onFloors, cells, this.corners, { coverAt: () => 1, riseAt: (at) => storeys.riseAt(at) }, OVER_FLOOR) : null;
    return true;
  }

  light(highlights: BoardHighlights): void {
    for (const material of this.shining) material.setFloat("lines", highlights.hasLines ? 1 : 0);
    for (const cells of [...this.cells, ...(this.raised ? [this.raised] : [])]) cells.light(highlights);
  }

  dispose(): void {
    for (const cells of this.cells.splice(0)) cells.dispose();
    this.side?.dispose();
    this.side = null;
    this.liquids.dispose();
    this.raised?.dispose();
    this.raised = null;
    this.storeys = null;
  }

  /** The materials of cells that can be lit. */
  private get shining(): readonly ShaderMaterial[] {
    return [this.top, this.wet, this.onFloors];
  }

  private get onGround(): readonly Mesh[] {
    return [...this.cells.map(({ mesh }) => mesh), ...(this.side ? [this.side] : []), ...this.liquids.drawn];
  }

  /** The slab's sides, along every edge with no cell beyond it; each keeps the cover of its cell in its second texture coordinate. */
  private cliff({ rim }: CellLattice, board: BoardPicture): Mesh {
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
