import { Color3, Matrix, Mesh, PointLight, Vector3, VertexData } from "@babylonjs/core";
import type { AbstractMesh, Material, Scene } from "@babylonjs/core";
import type { Board } from "../../../domain/battle/board";
import type { PropDefinition } from "../../../domain/model/battlefield";
import type { ModelUrl } from "../modelCatalogue";
import type { ModelLibrary } from "./modelLibrary";
import { planarMapped } from "./planarMapping";
import { fraction } from "./shapeBuilder";
import { lit, MAX_LIGHTS } from "./flatSurfaces";
import { SceneryView } from "./sceneryView";
import type { SurfaceLook } from "./surfaceLook";
import type { Glow } from "./atmosphere/boardAtmosphere";

/** Lamps that really light the board; the rest only glow. Two of the lights a material takes are the sky and the moon. */
const MAX_LAMP_LIGHTS = MAX_LIGHTS - 2;
/** How far a lamp's light reaches, in metres. */
const LAMP_RANGE = 9;
/** A lamp's brightness on a pitch-black board; it fades as the board gets brighter. */
const LAMP_INTENSITY = 1.6;
/** A lamp's light, and its fire, hang at this share of its height. */
const LAMP_HEIGHT = 0.9;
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

/** The board drawn: its ground, its patches of road, its scenery and its lamps. */
export class BoardView {
  private readonly scene: Scene;
  private readonly look: SurfaceLook;
  private readonly scenery: SceneryView;
  private readonly meshes: AbstractMesh[] = [];
  private readonly lights: PointLight[] = [];
  private readonly glowing: Glow[] = [];
  private readonly ownMaterials: Material[] = [];

  constructor(scene: Scene, look: SurfaceLook, library: ModelLibrary, modelUrl: ModelUrl) {
    this.scene = scene;
    this.look = look;
    this.scenery = new SceneryView(scene, look, library, modelUrl);
  }

  /** The board's glowing pieces: where each one's fire burns, and its light if it has one. */
  get glows(): readonly Glow[] {
    return this.glowing;
  }

  /** The meshes that cast shadows: the scenery. */
  get casters(): readonly AbstractMesh[] {
    return this.scenery.drawn;
  }

  /** Draws this board in place of the one before, once the models of its props have loaded. Says whether it was drawn. */
  async show(board: Board, props: readonly PropDefinition[]): Promise<boolean> {
    const drawn = await this.scenery.show(board, props, () => {
      this.clear();
      this.ground(board);
      for (const surface of board.surfaces) this.surface(surface.kind, surface.area);
    });
    if (!drawn) return false;
    this.lamps(board, props);
    return true;
  }

  dispose(): void {
    this.scenery.dispose();
    this.clear();
  }

  private clear(): void {
    for (const mesh of this.meshes.splice(0)) mesh.dispose();
    for (const light of this.lights.splice(0)) light.dispose();
    this.glowing.splice(0);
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

  /** Real lights for the first few glowing pieces; the rest glow without lighting their surroundings. */
  private lamps(board: Board, props: readonly PropDefinition[]): void {
    const glowing = board.pieces.flatMap((piece) => {
      const prop = props.find((candidate) => candidate.id === piece.propId);
      return prop?.glow ? [{ piece, prop, glow: prop.glow }] : [];
    });
    // The widest, braziers before lanterns, burn the biggest fires, so they get the real lights first.
    glowing.sort((a, b) => b.prop.size.width - a.prop.size.width);
    glowing.forEach(({ piece, prop, glow }, index) => {
      const at = new Vector3(piece.at.x, prop.size.height * LAMP_HEIGHT, piece.at.z);
      const colour = Color3.FromHexString(glow);
      this.glowing.push({ propId: prop.id, at, width: prop.size.width, colour, light: index < MAX_LAMP_LIGHTS ? this.lamp(at, colour, board) : null });
    });
  }

  private lamp(at: Vector3, colour: Color3, board: Board): PointLight {
    const light = new PointLight(`lamp ${this.lights.length}`, at.clone(), this.scene);
    light.diffuse = colour;
    light.specular = Color3.Black();
    light.range = LAMP_RANGE;
    light.intensity = LAMP_INTENSITY * (0.25 + (0.75 * board.mood.darkness) / 100);
    this.lights.push(light);
    return light;
  }

  private keep(mesh: AbstractMesh): void {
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
