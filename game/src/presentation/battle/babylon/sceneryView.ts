import { Mesh } from "@babylonjs/core";
import type { AbstractMesh, AssetContainer, Scene, TransformNode } from "@babylonjs/core";
import type { Board, SceneryPiece } from "../../../domain/battle/board";
import type { PropDefinition } from "../../../domain/model/battlefield";
import type { ModelUrl } from "../modelCatalogue";
import { drawAtAll, modelAtAll } from "./manyPlaces";
import type { ModelLibrary } from "./modelLibrary";
import { pieceMatrix } from "./piecePlace";
import { placeholderShape } from "./placeholders";
import { fraction } from "../fraction";
import type { SceneryLook } from "./surfaceLook";

/** The board's scenery: each prop's model, or its stand-in, drawn in one go for all its pieces, in the look given. */
export class SceneryView {
  private readonly scene: Scene;
  private readonly look: SceneryLook;
  private readonly library: ModelLibrary;
  private readonly modelUrl: ModelUrl;
  private readonly meshes: AbstractMesh[] = [];
  private readonly roots: TransformNode[] = [];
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
    const { root, meshes } = modelAtAll(model, prop.id, pieces.map((piece) => pieceMatrix(piece, prop)), (mesh) => this.look.dress(mesh, prop.kind));
    this.meshes.push(...meshes.map(asScenery));
    if (root) this.roots.push(root);
  }

  /** A prop without a model yet: its stand-in, one mesh per material, drawn once for all its pieces. */
  private placeholderPieces(prop: PropDefinition, pieces: readonly SceneryPiece[]): void {
    const shape = placeholderShape(prop, Math.floor(fraction(prop.id.length * 131 + prop.id.charCodeAt(0)) * 1000));
    for (const [surface, data] of shape) {
      const mesh = new Mesh(`${prop.id} ${surface}`, this.scene);
      data.applyToMesh(mesh);
      mesh.material = this.look.material(surface, prop.glow);
      drawAtAll(mesh, pieces.map((piece) => pieceMatrix(piece, prop)));
      this.meshes.push(asScenery(mesh));
    }
  }
}

function asScenery(mesh: Mesh): Mesh {
  mesh.receiveShadows = true;
  mesh.metadata = "scenery";
  return mesh;
}
