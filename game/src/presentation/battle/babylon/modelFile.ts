import { LoadAssetContainerAsync } from "@babylonjs/core";
import type { AssetContainer, Scene } from "@babylonjs/core";
import { GLTFLoaderAnimationStartMode } from "@babylonjs/loaders/glTF";

/** A model's file, for copies to be made of it. Babylon would play its first move for good, on every bone and every frame, though nobody sees the original. */
export function openModel(bytes: ArrayBufferView, scene: Scene): Promise<AssetContainer> {
  return LoadAssetContainerAsync(bytes, scene, { pluginExtension: ".glb", pluginOptions: { gltf: { animationStartMode: GLTFLoaderAnimationStartMode.NONE } } });
}
