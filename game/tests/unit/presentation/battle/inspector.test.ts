import { Mesh, NullEngine, Scene, SkeletonViewer } from "@babylonjs/core";
import { AbstractEngine } from "@babylonjs/core/Engines/abstractEngine";
import { Tools } from "@babylonjs/core/Misc/tools";
import { GLTFLoaderAnimationStartMode } from "@babylonjs/loaders/glTF/index";
import { afterEach, describe, expect, it, vi } from "vitest";
import { INSPECTOR_URL, showInspector } from "../../../../src/presentation/battle/babylon/inspector";

type Globals = { INSPECTOR?: { ShowInspector(scene: Scene): void }; BABYLON?: { Mesh: unknown; Debug: { SkeletonViewer: unknown }; GLTFLoaderAnimationStartMode: unknown } };
const globals = globalThis as unknown as Globals;

afterEach(() => {
  delete globals.INSPECTOR;
  delete globals.BABYLON;
  vi.restoreAllMocks();
});

describe("Babylon's inspector", () => {
  it("is downloaded once, in the game's own Babylon version, and shown over the scene", async () => {
    const shown: Scene[] = [];
    const download = vi.spyOn(Tools, "LoadScriptAsync").mockImplementation(() => {
      globals.INSPECTOR = { ShowInspector: (scene) => shown.push(scene) };
      return Promise.resolve();
    });
    const scene = new Scene(new NullEngine());
    await showInspector(scene);
    await showInspector(scene);
    expect(download).toHaveBeenCalledTimes(1);
    expect(download).toHaveBeenCalledWith(INSPECTOR_URL);
    expect(INSPECTOR_URL).toContain(`@${AbstractEngine.Version}/`);
    expect(shown).toEqual([scene, scene]);
  });

  it("finds the game's own Babylon where it looks for it", async () => {
    globals.INSPECTOR = { ShowInspector: () => {} };
    await showInspector(new Scene(new NullEngine()));
    const babylon = globals.BABYLON!;
    expect(babylon.Mesh).toBe(Mesh);
    expect(babylon.Debug.SkeletonViewer).toBe(SkeletonViewer);
    expect(babylon.GLTFLoaderAnimationStartMode).toBe(GLTFLoaderAnimationStartMode);
  });

  it("passes on a failed download", async () => {
    vi.spyOn(Tools, "LoadScriptAsync").mockRejectedValue(new Error("offline"));
    await expect(showInspector(new Scene(new NullEngine()))).rejects.toThrow();
  });
});
