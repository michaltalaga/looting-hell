import { LoadAssetContainerAsync } from "@babylonjs/core";
import type { AssetContainer, Scene } from "@babylonjs/core";
import "@babylonjs/loaders/glTF";

/** Reads a model's bytes. Over HTTP in the game, from memory in tests. */
export type ReadModel = (url: string) => Promise<ArrayBufferView>;

/** Loads each model file once; whoever draws it makes its own copy. */
export class ModelLibrary {
  private readonly scene: Scene;
  private readonly read: ReadModel;
  private readonly loaded = new Map<string, Promise<AssetContainer>>();

  constructor(scene: Scene, read: ReadModel) {
    this.scene = scene;
    this.read = read;
  }

  get(url: string): Promise<AssetContainer> {
    let found = this.loaded.get(url);
    if (!found) {
      found = this.read(url).then((bytes) => LoadAssetContainerAsync(bytes, this.scene, { pluginExtension: ".glb" }));
      this.loaded.set(url, found);
    }
    return found;
  }
}
