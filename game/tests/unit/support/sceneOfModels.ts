import { NullEngine, Scene } from "@babylonjs/core";
import { ModelLibrary } from "../../../src/presentation/battle/babylon/modelLibrary";
import { readModel } from "./publicFiles";

/**
 * A scene that nobody sees, and the game's own models to put in it. `atTheEnd` says when both are put away: `afterAll` for
 * a scene that the tests of a file or a `describe` share, `onTestFinished` for one of a single test.
 */
export function sceneOfModels(atTheEnd: (putAway: () => void) => void): { readonly scene: Scene; readonly library: ModelLibrary } {
  const scene = new Scene(new NullEngine());
  atTheEnd(() => scene.getEngine().dispose());
  return { scene, library: new ModelLibrary(scene, readModel) };
}
