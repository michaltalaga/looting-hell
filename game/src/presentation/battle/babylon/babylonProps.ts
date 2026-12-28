import type { AbstractMesh, AssetContainer, Scene } from "@babylonjs/core";
import { Mesh } from "@babylonjs/core";
import type { PropLook } from "../../../domain/model/scenery";
import type { Matrix } from "../../space/matrix";
import type { PropEngine, PropModel, PropsPut } from "../boardEngine";
import { fraction } from "../fraction";
import { drawAtAll, modelAtAll } from "./manyPlaces";
import type { ModelLibrary } from "./modelLibrary";
import { placeholderShape } from "./placeholders";
import type { SceneryLook } from "./surfaceLook";

/** Draws the props of a board with Babylon, in the look given: each prop's model, or its stand-in, in one go for all of its places. */
export class BabylonProps implements PropEngine {
  private readonly scene: Scene;
  private readonly look: SceneryLook;
  private readonly library: ModelLibrary;
  private readonly shown = new Set<readonly AbstractMesh[]>();

  constructor(scene: Scene, look: SceneryLook, library: ModelLibrary) {
    this.scene = scene;
    this.look = look;
    this.library = library;
  }

  /** What all props are drawn of: what is seen, and throws shadows. */
  get drawn(): readonly AbstractMesh[] {
    return [...this.shown].flat();
  }

  async propOf(prop: PropLook, url: string | null): Promise<PropModel> {
    const model = url ? await this.library.get(url).catch(() => null) : null;
    return { putAll: (places, moves) => (model ? this.putModel(model, prop, places, moves) : this.putPlaceholder(prop, places, moves)) };
  }

  /** A prop with a model: each of its meshes drawn once for all its places. */
  private putModel(model: AssetContainer, prop: PropLook, places: readonly Matrix[], moves: boolean): PropsPut {
    const { root, meshes, moveTo } = modelAtAll(model, prop.id, places, (mesh) => this.look.dress(mesh, prop.kind), moves);
    return this.put(meshes, moveTo, () => root?.dispose());
  }

  /** A prop without a model yet: its stand-in, one mesh per material, drawn once for all its places. */
  private putPlaceholder(prop: PropLook, places: readonly Matrix[], moves: boolean): PropsPut {
    const shape = placeholderShape(prop, Math.floor(fraction(prop.id.length * 131 + prop.id.charCodeAt(0)) * 1000));
    const parts = [...shape].map(([surface, data]) => {
      const mesh = new Mesh(`${prop.id} ${surface}`, this.scene);
      data.applyToMesh(mesh);
      mesh.material = this.look.material(surface, prop.glow);
      return { mesh, move: drawAtAll(mesh, places, moves) };
    });
    return this.put(parts.map(({ mesh }) => mesh), (other) => parts.forEach(({ move }) => move(other)));
  }

  private put(meshes: readonly Mesh[], moveTo: PropsPut["moveTo"], gone: () => void = () => undefined): PropsPut {
    for (const mesh of meshes) {
      mesh.receiveShadows = true;
      mesh.metadata = "scenery";
    }
    this.shown.add(meshes);
    return {
      moveTo,
      show: (isSeen) => meshes.forEach((mesh) => mesh.setEnabled(isSeen)),
      remove: () => {
        this.shown.delete(meshes);
        for (const mesh of meshes) mesh.dispose();
        gone();
      },
    };
  }
}
