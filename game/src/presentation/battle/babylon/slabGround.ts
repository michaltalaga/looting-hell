import { Color3, Mesh, VertexData } from "@babylonjs/core";
import type { Material, Scene, StandardMaterial } from "@babylonjs/core";
import type { Board } from "../../../domain/battle/board";
import { seenFrom } from "../../../domain/battle/footprint";
import type { Point } from "../../../domain/battle/point";
import type { GridSpace } from "../../../domain/battle/ports/gridSpace";
import { levelOf } from "../../../domain/battle/storeys";
import type { PropDefinition } from "../../../domain/model/battlefield";
import type { BoardGround, BoardGroundFactory } from "./boardGround";
import type { CellLattice, LatticeCell } from "./cellLattice";
import { cliffOf } from "./cliffShape";
import { lit } from "./flatSurfaces";
import type { Cover } from "./groundCover";
import { coverOf, PAST_DARK, slabLattice, underOf } from "./groundCover";
import { clearOf, cutAlong, FLOOR_COVER, floorsDrawnFor, floorUnder } from "./houseFloors";
import { boardLiquids, streamsOver } from "./liquid/boardLiquids";
import { LiquidView } from "./liquid/liquidView";
import { fraction } from "../fraction";
import type { StandingHouse } from "../standingHouses";
import { housesOn } from "../standingHouses";
import type { SurfaceLook } from "./surfaceLook";

/** The look's ground materials the slab is drawn with. */
type GroundMaterial = "ground" | "grass" | "road" | "planks";

/** How each cover looks: the ground material it is drawn with, and the colour that tints it. */
const COVER_LOOKS: Readonly<Record<Cover, { readonly material: GroundMaterial; readonly colour: string }>> = {
  grass: { material: "grass", colour: "#a5a65c" },
  earth: { material: "ground", colour: "#9c8361" },
  rock: { material: "ground", colour: "#7d746e" },
  cobble: { material: "road", colour: "#ffffff" },
  ash: { material: "ground", colour: "#857a7d" },
  cinders: { material: "ground", colour: "#655a5e" },
  crust: { material: "ground", colour: "#5f4c4d" },
  lava_cracks: { material: "ground", colour: "#8a3a22" },
  ice: { material: "ground", colour: "#a2c4da" },
  snow: { material: "ground", colour: "#e6eef4" },
  flesh: { material: "ground", colour: "#a5595a" },
  gristle: { material: "ground", colour: "#c98d86" },
  flagstone: { material: "road", colour: "#8f8a94" },
  mud: { material: "ground", colour: "#5f4630" },
  gore: { material: "ground", colour: "#6e231f" },
  bog: { material: "grass", colour: "#6f7a48" },
  stagnant: { material: "ground", colour: "#4b5138" },
  sand: { material: "ground", colour: "#d8b47c" },
  scorched: { material: "ground", colour: "#7a5a3c" },
  withered: { material: "grass", colour: "#8c7462" },
  planks: { material: "planks", colour: "#9a8674" },
};
/** How much a cell's shade may differ from the next one's. */
const SHADE_SPREAD = 0.1;
/** Each cell shows its texture from another spot, up to this far off, in metres, so stains and puddles don't line up in rows. */
const TEXTURE_SHIFT = 3;

/** Triangles gathered corner by corner: each corner's place, its texture coordinates in metres and its colour. */
interface Triangles {
  readonly positions: number[];
  readonly uvs: number[];
  readonly colours: number[];
}

/**
 * The board as a slab of ground cut out along its cells, as the pixel looks draw it: each cell in its cover, a darker
 * ragged ring past the grid, and the earth under it seen from the side. Nothing lies round it.
 */
export class SlabGround implements BoardGround {
  private readonly scene: Scene;
  private readonly look: SurfaceLook;
  private readonly gridOf: (board: Board) => GridSpace;
  private readonly plain: StandardMaterial;
  private readonly liquids: LiquidView;
  private readonly meshes: Mesh[] = [];

  constructor(scene: Scene, look: SurfaceLook, gridOf: (board: Board) => GridSpace) {
    this.scene = scene;
    this.look = look;
    this.gridOf = gridOf;
    // White, for the ground's own colours, where the look has no material for a kind of ground.
    this.plain = lit("plain ground", scene);
    this.liquids = new LiquidView(scene, (kind) => look.liquid(kind));
  }

  show(board: Board, props: readonly PropDefinition[]): void {
    this.clear();
    const lattice = slabLattice(this.gridOf(board), streamsOver(board.pieces, props));
    this.top(lattice, board, housesOn(board, props));
    this.mesh("cliff", cliffOf(lattice.rim, underOf(board)), "ground");
    this.liquids.show(boardLiquids(board.pieces, props, lattice));
  }

  setShown(isShown: boolean): void {
    for (const mesh of [...this.meshes, ...this.liquids.drawn]) mesh.setEnabled(isShown);
  }

  dispose(): void {
    this.clear();
    this.liquids.dispose();
    this.plain.dispose();
  }

  private clear(): void {
    for (const mesh of this.meshes.splice(0)) mesh.dispose();
  }

  /** The cells' tops, one mesh for each material they are drawn with; those that a house stands over are cut along its floor, and have a hole where stairs lead down from it. */
  private top({ cells, corners }: CellLattice, board: Board, houses: readonly StandingHouse[]): void {
    const floors = floorsDrawnFor(houses);
    const holes = board.stairs.filter(({ at }) => levelOf(at) < 0);
    const byMaterial = new Map<GroundMaterial, Triangles>();
    const lay = (patch: readonly Point[], cover: Cover, shade: number, mapped: (at: Point) => Point) => {
      const { material, colour } = COVER_LOOKS[cover];
      const shape = byMaterial.get(material) ?? { positions: [], uvs: [], colours: [] };
      byMaterial.set(material, shape);
      addPatch(shape, patch, Color3.FromHexString(colour).toLinearSpace().scale(shade), mapped);
    };
    for (const cell of cells) {
      const patch = corners.map(({ x, z }) => ({ x: cell.at.x + x, z: cell.at.z + z }));
      const floor = floorUnder(floors, cell, corners);
      const { on, beside } = floor ? cutAlong(floor, patch) : { on: [], beside: [patch] };
      const shift = { x: rollOf(cell, 1) * TEXTURE_SHIFT, z: rollOf(cell, 2) * TEXTURE_SHIFT };
      for (const piece of beside) lay(piece, coverOf(cell, board), shadeOf(cell), (at) => ({ x: at.x + shift.x, z: at.z + shift.z }));
      // Its boards run on from cell to cell, along the house.
      if (floor) { for (const piece of clearOf(holes, on)) lay(piece, FLOOR_COVER, 1, (at) => seenFrom(floor, at)); }
    }
    for (const [material, shape] of byMaterial) this.mesh(`cells ${material}`, facingUp(shape), material);
  }

  private mesh(name: string, data: VertexData, kind: GroundMaterial): void {
    const mesh = new Mesh(name, this.scene);
    data.applyToMesh(mesh);
    mesh.material = this.look.ground(kind) ?? (this.plain as Material);
    mesh.metadata = "ground";
    mesh.isPickable = false;
    mesh.receiveShadows = true;
    this.meshes.push(mesh);
  }
}

/** A slab cut along the cells of the grid `gridOf` lays on a board. */
export function slabGround(gridOf: (board: Board) => GridSpace): BoardGroundFactory {
  return (scene, look) => new SlabGround(scene, look, gridOf);
}

/** Adds a patch of ground, a fan of triangles from its first corner, wound to face up; `mapped` says which spot of its texture shows where, in metres. */
function addPatch(shape: Triangles, corners: readonly Point[], colour: Color3, mapped: (at: Point) => Point): void {
  for (let corner = 1; corner + 1 < corners.length; corner += 1) {
    for (const at of [corners[0], corners[corner + 1], corners[corner]] as Point[]) {
      const texture = mapped(at);
      shape.positions.push(at.x, 0, at.z);
      shape.uvs.push(texture.x, texture.z);
      shape.colours.push(colour.r, colour.g, colour.b, 1);
    }
  }
}

function facingUp({ positions, uvs, colours }: Triangles): VertexData {
  const corners = Array.from({ length: positions.length / 3 }, (_, corner) => corner);
  return Object.assign(new VertexData(), { positions, uvs, colors: colours, normals: corners.flatMap(() => [0, 1, 0]), indices: corners });
}

/** How light a cell is: a little of its own, and darker past the grid, where no fighter can go. */
function shadeOf(cell: LatticeCell): number {
  return (1 + (rollOf(cell, 0) - 0.5) * SHADE_SPREAD) * PAST_DARK ** cell.past;
}

/** A repeatable number from 0 to 1 for a cell; another `salt` gives it another. */
function rollOf({ at }: LatticeCell, salt: number): number {
  return fraction(Math.round(at.x * 61) * 53 + Math.round(at.z * 67) + salt * 7919);
}
