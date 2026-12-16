import * as Babylon from "@babylonjs/core";
import type { Scene } from "@babylonjs/core";
import { AbstractEngine } from "@babylonjs/core/Engines/abstractEngine";
import { Tools } from "@babylonjs/core/Misc/tools";
import * as GLTF from "@babylonjs/loaders/glTF/index";

/** What Babylon's inspector script puts in `globalThis.INSPECTOR`. */
type InspectorGlobal = { ShowInspector(scene: Scene): unknown };

/** The inspector in the version the game uses, from npm's public mirror, so the game carries none of it. */
export const INSPECTOR_URL = `https://cdn.jsdelivr.net/npm/babylonjs-inspector@${AbstractEngine.Version}/babylon.inspector-v2.bundle.js`;

/** Stands in for Babylon's materials package, which the game doesn't use: nothing in the scene is one. */
class AbsentMaterial {}

/**
 * Babylon as the inspector's script expects it, from the game's own copy, so its checks recognise the game's meshes and lights.
 * Packages the game doesn't have are left out; the inspector's grid and name labels need them, so those two switches do nothing.
 */
function babylonGlobals(): object {
  return {
    BABYLON: {
      ...Babylon,
      ...GLTF,
      Debug: Babylon,
      SkyMaterial: AbsentMaterial,
      GridMaterial: AbsentMaterial,
      registerBuiltInLoaders: () => {},
    },
    ADDONS: {},
  };
}

/** Opens Babylon's inspector over the scene, for trying things out on a developer's own machine. */
export async function showInspector(scene: Scene): Promise<void> {
  Object.assign(globalThis, babylonGlobals());
  if (!("INSPECTOR" in globalThis)) await Tools.LoadScriptAsync(INSPECTOR_URL);
  (globalThis as unknown as { INSPECTOR: InspectorGlobal }).INSPECTOR.ShowInspector(scene);
}
