import { LoadAssetContainerAsync, PBRMaterial } from "@babylonjs/core";
import type { AssetContainer, Scene } from "@babylonjs/core";
import "@babylonjs/loaders/glTF";
import { MAX_LIGHTS, takeLights } from "./lightCap";

/** Reads a model's bytes. Over HTTP in the game, from memory in tests. */
export type ReadModel = (url: string) => Promise<ArrayBufferView>;

/** Loads each model file once; whoever draws it makes its own copy. */
export class ModelLibrary {
  private readonly scene: Scene;
  private readonly read: ReadModel;
  private readonly loaded = new Map<string, Promise<AssetContainer>>();
  private pending = 0;

  constructor(scene: Scene, read: ReadModel) {
    this.scene = scene;
    this.read = read;
  }

  get(url: string): Promise<AssetContainer> {
    let found = this.loaded.get(url);
    if (!found) {
      this.pending += 1;
      found = this.read(url)
        .then((bytes) => LoadAssetContainerAsync(bytes, this.scene, { pluginExtension: ".glb" }))
        .then((model) => {
          for (const material of model.materials) if (material instanceof PBRMaterial) takeLights(material, MAX_LIGHTS);
          return model;
        })
        .finally(() => {
          this.pending -= 1;
        });
      this.loaded.set(url, found);
    }
    return found;
  }

  /** Whether a model asked for is still on its way. */
  get loading(): boolean {
    return this.pending > 0;
  }
}
