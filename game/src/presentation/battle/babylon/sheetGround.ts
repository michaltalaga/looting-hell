import { Color3, Matrix, Mesh, VertexData } from "@babylonjs/core";
import type { Material, Scene } from "@babylonjs/core";
import type { Board } from "../../../domain/battle/board";
import type { BoardGround } from "./boardGround";
import { lit } from "./flatSurfaces";
import { planarMapped } from "./planarMapping";
import { fraction } from "./shapeBuilder";
import type { SurfaceLook } from "./surfaceLook";

/** Ground squares per metre, for the ground's mottling. */
const GROUND_DETAIL = 1;
const MOST_GROUND_SQUARES = 96;
/** How much the ground's colour varies from square to square. */
const MOTTLING = 0.06;
/** How far the dark ground round the board reaches, in board sizes, how dark it is next to the board's, and how far below it lies. */
const SURROUNDS = 5;
const SURROUNDS_SHADE = 0.55;
const SURROUNDS_DROP = -0.03;
/** How patches of ground of each kind look. */
const SURFACE_LOOKS: Readonly<Record<string, { readonly colour: string; readonly rise: number }>> = {
  road: { colour: "#4b4540", rise: 0.015 },
};

/** Flat ground: a sheet for the board with its patches of road, and darker ground all round it, fading into the fog. */
export class SheetGround implements BoardGround {
  private readonly scene: Scene;
  private readonly look: SurfaceLook;
  private readonly meshes: Mesh[] = [];
  private readonly ownMaterials: Material[] = [];

  constructor(scene: Scene, look: SurfaceLook) {
    this.scene = scene;
    this.look = look;
  }

  show(board: Board): void {
    this.dispose();
    this.ground(board);
    for (const surface of board.surfaces) this.surface(surface.kind, surface.area);
  }

  dispose(): void {
    for (const mesh of this.meshes.splice(0)) mesh.dispose();
    for (const material of this.ownMaterials.splice(0)) material.dispose();
  }

  /** The board's ground, mottled, with darker ground round it fading into the fog: in the look's ground material, or plain. */
  private ground(board: Board): void {
    const base = Color3.FromHexString(board.ground);
    const material = this.look.ground("ground") ?? this.own(lit("ground", this.scene));
    const squares = Math.min(MOST_GROUND_SQUARES, Math.ceil(Math.max(board.width, board.depth) * GROUND_DETAIL));
    this.sheet("ground", board.width, board.depth, squares, board, material, (x, z) => base.scale(1 + (fraction(Math.round(x * 7) * 7919 + Math.round(z * 7)) - 0.5) * 2 * MOTTLING));
    const dark = base.scale(SURROUNDS_SHADE);
    this.sheet("surrounds", board.width * SURROUNDS, board.depth * SURROUNDS, 1, board, material, () => dark).position.y = SURROUNDS_DROP;
  }

  /** A flat sheet of ground centred on the board, coloured spot by spot, its texture coordinates in metres. */
  private sheet(name: string, width: number, depth: number, subdivisions: number, board: Board, material: Material, colourAt: (x: number, z: number) => Color3): Mesh {
    const sheet = new Mesh(name, this.scene);
    const data = planarMapped(VertexData.CreateGround({ width, height: depth, subdivisions }), Matrix.Translation(board.width / 2, 0, board.depth / 2));
    const positions = data.positions ?? [];
    const colours: number[] = [];
    for (let index = 0; index < positions.length; index += 3) {
      const colour = colourAt(positions[index] as number, positions[index + 2] as number);
      colours.push(colour.r, colour.g, colour.b, 1);
    }
    data.colors = colours;
    data.applyToMesh(sheet);
    sheet.position.set(board.width / 2, 0, board.depth / 2);
    sheet.material = material;
    this.keep(sheet);
    return sheet;
  }

  /** A patch of ground of a kind the board knows, such as a road: in the look's material for it, or in its own colour. */
  private surface(kind: string, area: Board["surfaces"][number]["area"]): void {
    const look = SURFACE_LOOKS[kind];
    if (!look) return;
    const patch = new Mesh(kind, this.scene);
    // Texture coordinates in metres, measured from the board's corner, so patches side by side line up.
    planarMapped(VertexData.CreateGround({ width: area.x1 - area.x0, height: area.z1 - area.z0 }), Matrix.Translation((area.x0 + area.x1) / 2, 0, (area.z0 + area.z1) / 2)).applyToMesh(patch);
    patch.position.set((area.x0 + area.x1) / 2, look.rise, (area.z0 + area.z1) / 2);
    patch.material = this.look.ground(kind) ?? this.plainPatch(kind, look.colour);
    this.keep(patch);
  }

  private plainPatch(kind: string, colour: string): Material {
    const material = this.own(lit(kind, this.scene));
    material.diffuseColor = Color3.FromHexString(colour);
    return material;
  }

  private keep(mesh: Mesh): void {
    mesh.metadata = "ground";
    mesh.isPickable = false;
    mesh.receiveShadows = true;
    this.meshes.push(mesh);
  }

  private own<M extends Material>(material: M): M {
    this.ownMaterials.push(material);
    return material;
  }
}
