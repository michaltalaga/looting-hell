import { PBRMaterial } from "@babylonjs/core";
import type { AssetContainer, Scene } from "@babylonjs/core";
import type { MoveSource } from "../../figures/moves/recordedMove";
import { MAX_LIGHTS, takeLights } from "./lightCap";
import { openModel } from "./modelFile";

/** Reads a model's bytes. Over HTTP in the game, from memory in tests. */
export type ReadModel = (url: string) => Promise<ArrayBufferView>;

/** Where what a picture shows comes from: its models, and how the bodies among them move. Without a source of those, they are recorded in the page itself, a little beside each frame. */
export interface ModelSource {
  readonly read: ReadModel;
  readonly moves?: MoveSource | undefined;
}

/** Makes a model of a file's bytes. */
export type OpenModel = (bytes: ArrayBufferView, scene: Scene) => Promise<AssetContainer>;

/** Loads each model file once, but for one that couldn't be loaded; whoever draws it makes its own copy. */
export class ModelLibrary {
  private readonly scene: Scene;
  private readonly read: ReadModel;
  private readonly open: OpenModel;
  private readonly loaded = new Map<string, Promise<AssetContainer>>();
  private pending = 0;

  constructor(scene: Scene, read: ReadModel, open: OpenModel = openModel) {
    this.scene = scene;
    this.read = read;
    this.open = open;
  }

  get(url: string): Promise<AssetContainer> {
    let found = this.loaded.get(url);
    if (!found) {
      this.pending += 1;
      found = this.read(url)
        .then((bytes) => this.open(bytes, this.scene))
        .then((model) => {
          for (const material of model.materials) if (material instanceof PBRMaterial) takeLights(material, MAX_LIGHTS);
          return model;
        })
        .finally(() => {
          this.pending -= 1;
        });
      this.loaded.set(url, found);
      // What couldn't be read once may be there the next time it is asked for.
      found.catch(() => this.loaded.delete(url));
    }
    return found;
  }

  /** Whether a model asked for is still on its way. */
  get loading(): boolean {
    return this.pending > 0;
  }
}
