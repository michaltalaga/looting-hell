import { Color3, Matrix, Mesh, PointLight, Vector3, VertexData } from "@babylonjs/core";
import type { AbstractMesh, AssetContainer, Material, Scene, TransformNode } from "@babylonjs/core";
import type { Board, SceneryPiece } from "../../../domain/battle/board";
import type { PropDefinition } from "../../../domain/model/battlefield";
import type { ModelUrl } from "../modelCatalogue";
import type { ModelLibrary } from "./modelLibrary";
import { placeholderShape } from "./placeholders";
import { planarMapped } from "./planarMapping";
import { fraction } from "./shapeBuilder";
import { lit, MAX_LIGHTS } from "./flatSurfaces";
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
/** Stand-ins of these kinds look round from above, so each is spun its own way: only how it looks, not where it stands. */
const SPUN_KINDS = new Set(["tree", "rock"]);

/** The board drawn: its ground, its patches of road, its scenery and its lamps. */
export class BoardView {
  private readonly scene: Scene;
  private readonly look: SurfaceLook;
  private readonly library: ModelLibrary;
  private readonly modelUrl: ModelUrl;
  private readonly meshes: AbstractMesh[] = [];
  private readonly lights: PointLight[] = [];
  private readonly glowing: Glow[] = [];
  private readonly ownMaterials: Material[] = [];
  /** Counts calls to show, so a slower one that was overtaken draws nothing. */
  private generation = 0;

  constructor(scene: Scene, look: SurfaceLook, library: ModelLibrary, modelUrl: ModelUrl) {
    this.scene = scene;
    this.look = look;
    this.library = library;
    this.modelUrl = modelUrl;
  }

  /** The board's glowing pieces: where each one's fire burns, and its light if it has one. */
  get glows(): readonly Glow[] {
    return this.glowing;
  }

  /** The meshes that cast shadows: the scenery. */
  get casters(): readonly AbstractMesh[] {
    return this.meshes.filter((mesh) => mesh.metadata === "scenery");
  }

  /** Draws this board in place of the one before, once the models of its props have loaded. Says whether it was drawn. */
  async show(board: Board, props: readonly PropDefinition[]): Promise<boolean> {
    const generation = ++this.generation;
    const used = props.filter((prop) => board.pieces.some((piece) => piece.propId === prop.id));
    const models = await Promise.all(used.map(async (prop) => {
      const url = this.modelUrl("props", prop.id);
      // A model that can't be read is drawn as its stand-in.
      return url ? await this.library.get(url).catch(() => null) : null;
    }));
    if (generation !== this.generation) return false;
    this.clear();
    this.ground(board);
    for (const surface of board.surfaces) this.surface(surface.kind, surface.area);
    for (const [index, prop] of used.entries()) {
      const pieces = board.pieces.filter((piece) => piece.propId === prop.id);
      const model = models[index];
      if (model) this.modelPieces(model, prop, pieces);
      else this.placeholderPieces(prop, pieces);
    }
    this.lamps(board, props);
    return true;
  }

  dispose(): void {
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
    this.keep(sheet, "ground");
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
    this.keep(patch, "ground");
  }

  private plainPatch(kind: string, colour: string): Material {
    const material = this.own(lit(kind, this.scene));
    material.diffuseColor = Color3.FromHexString(colour);
    return material;
  }

  /** A prop with a model: each of its meshes drawn once for all its pieces. */
  private modelPieces(model: AssetContainer, prop: PropDefinition, pieces: readonly SceneryPiece[]): void {
    const copy = model.instantiateModelsToScene((name) => `${prop.id} ${name}`, false, { doNotInstantiate: true });
    for (const group of copy.animationGroups) group.dispose();
    const root = copy.rootNodes[0] as TransformNode | undefined;
    for (const mesh of root?.getChildMeshes(false) ?? []) {
      if (mesh.getTotalVertices() === 0) continue;
      // The model's own matrix keeps glTF's mirror; each copy only adds where it stands.
      const world = mesh.computeWorldMatrix(true).clone();
      const inverse = Matrix.Invert(world);
      this.look.dress(mesh as Mesh, prop.kind);
      this.instance(mesh as Mesh, pieces.map((piece) => world.multiply(placement(piece, prop)).multiply(inverse)));
    }
    if (root) this.meshes.push(root as AbstractMesh);
  }

  /** A prop without a model yet: its stand-in, one mesh per material, drawn once for all its pieces. */
  private placeholderPieces(prop: PropDefinition, pieces: readonly SceneryPiece[]): void {
    const shape = placeholderShape(prop, Math.floor(fraction(prop.id.length * 131 + prop.id.charCodeAt(0)) * 1000));
    for (const [surface, data] of shape) {
      const mesh = new Mesh(`${prop.id} ${surface}`, this.scene);
      data.applyToMesh(mesh);
      mesh.material = this.look.material(surface, prop.glow);
      this.instance(mesh, pieces.map((piece) => placement(piece, prop)));
    }
  }

  private instance(mesh: Mesh, matrices: readonly Matrix[]): void {
    const buffer = new Float32Array(matrices.length * 16);
    matrices.forEach((matrix, index) => matrix.copyToArray(buffer, index * 16));
    mesh.thinInstanceSetBuffer("matrix", buffer, 16, true);
    mesh.thinInstanceRefreshBoundingInfo(false);
    mesh.receiveShadows = true;
    mesh.isPickable = false;
    this.keep(mesh, "scenery");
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

  private keep(mesh: AbstractMesh, role: "ground" | "scenery"): void {
    mesh.metadata = role;
    mesh.isPickable = false;
    if (role === "ground") mesh.receiveShadows = true;
    this.meshes.push(mesh);
  }

  private own<M extends Material>(material: M): M {
    this.ownMaterials.push(material);
    return material;
  }
}

/** Where a piece stands, turned its way; round-looking stand-ins also spun their own way. */
function placement(piece: SceneryPiece, prop: PropDefinition): Matrix {
  const spin = SPUN_KINDS.has(prop.kind) ? fraction(Math.round(piece.at.x * 100) * 31 + Math.round(piece.at.z * 100)) * Math.PI * 2 : 0;
  return Matrix.RotationY((piece.turn * Math.PI) / 2 + spin).multiply(Matrix.Translation(piece.at.x, 0, piece.at.z));
}
