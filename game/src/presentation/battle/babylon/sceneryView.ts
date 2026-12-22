import { Matrix, Mesh } from "@babylonjs/core";
import type { AbstractMesh, AssetContainer, Scene, TransformNode } from "@babylonjs/core";
import type { Board, SceneryPiece } from "../../../domain/battle/board";
import type { PropDefinition } from "../../../domain/model/battlefield";
import type { ModelUrl } from "../modelCatalogue";
import type { ModelLibrary } from "./modelLibrary";
import { placeholderShape } from "./placeholders";
import { fraction } from "./shapeBuilder";
import type { SceneryLook } from "./surfaceLook";

/** Props of these kinds look round from above, so each is spun its own way: only how it looks, not where it stands. */
const SPUN_KINDS = new Set(["tree", "rock"]);

/** The board's scenery: each prop's model, or its stand-in, drawn in one go for all its pieces, in the look given. */
export class SceneryView {
  private readonly scene: Scene;
  private readonly look: SceneryLook;
  private readonly library: ModelLibrary;
  private readonly modelUrl: ModelUrl;
  private readonly meshes: AbstractMesh[] = [];
  private readonly roots: AbstractMesh[] = [];
  /** Counts calls to show, so a slower one that was overtaken draws nothing. */
  private generation = 0;

  constructor(scene: Scene, look: SceneryLook, library: ModelLibrary, modelUrl: ModelUrl) {
    this.scene = scene;
    this.look = look;
    this.library = library;
    this.modelUrl = modelUrl;
  }

  /** The scenery's meshes: what is seen, and throws shadows. */
  get drawn(): readonly AbstractMesh[] {
    return this.meshes;
  }

  /**
   * Draws this board's scenery in place of the one before, once its models have loaded; `before` runs just ahead
   * of that, for whatever changes with it. Says whether it was drawn.
   */
  async show(board: Board, props: readonly PropDefinition[], before: () => void): Promise<boolean> {
    const generation = ++this.generation;
    const used = props.filter((prop) => board.pieces.some((piece) => piece.propId === prop.id));
    const models = await Promise.all(used.map(async (prop) => {
      const url = this.modelUrl("props", prop.id);
      // A model that can't be read is drawn as its stand-in.
      return url ? await this.library.get(url).catch(() => null) : null;
    }));
    if (generation !== this.generation) return false;
    this.clear();
    before();
    for (const [index, prop] of used.entries()) {
      const pieces = board.pieces.filter((piece) => piece.propId === prop.id);
      const model = models[index];
      if (model) this.modelPieces(model, prop, pieces);
      else this.placeholderPieces(prop, pieces);
    }
    return true;
  }

  dispose(): void {
    this.generation += 1;
    this.clear();
  }

  private clear(): void {
    for (const mesh of [...this.meshes.splice(0), ...this.roots.splice(0)]) mesh.dispose();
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
    if (root) this.roots.push(root as AbstractMesh);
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
    mesh.metadata = "scenery";
    this.meshes.push(mesh);
  }
}

/** Where a piece stands, turned its way; round-looking props also spun their own way. */
function placement(piece: SceneryPiece, prop: PropDefinition): Matrix {
  const spin = SPUN_KINDS.has(prop.kind) ? fraction(Math.round(piece.at.x * 100) * 31 + Math.round(piece.at.z * 100)) * Math.PI * 2 : 0;
  return Matrix.RotationY((piece.turn * Math.PI) / 2 + spin).multiply(Matrix.Translation(piece.at.x, 0, piece.at.z));
}
