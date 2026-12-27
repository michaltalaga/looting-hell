import { LoadAssetContainerAsync } from "@babylonjs/core";
import type { AssetContainer, Scene } from "@babylonjs/core";
import { GLTFLoaderAnimationStartMode } from "@babylonjs/loaders/glTF";
import { letWindBlow } from "./wind/windPlugin";

/** A model's file, for copies to be made of it, whose loose cloth moves in the wind wherever it is shown. Babylon would play its first move for good, on every bone and every frame, though nobody sees the original. */
export async function openModel(bytes: ArrayBufferView, scene: Scene): Promise<AssetContainer> {
  const model = await LoadAssetContainerAsync(bytes, scene, { pluginExtension: ".glb", pluginOptions: { gltf: { animationStartMode: GLTFLoaderAnimationStartMode.NONE } } });
  letWindBlow(model);
  return model;
}
