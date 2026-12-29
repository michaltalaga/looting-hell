import type { AssetContainer, Scene } from "@babylonjs/core";
import { LoadAssetContainerAsync, NullEngine, Scene as EngineScene } from "@babylonjs/core";
import { GLTFLoaderAnimationStartMode } from "@babylonjs/loaders/glTF";
import { atOnce } from "../../../figures/bitByBit";
import type { MovesAsked, RecordedMoves } from "../../../figures/moves/recordedMove";
import type { ReadModel } from "../modelLibrary";
import { ModelLibrary } from "../modelLibrary";
import { MoveRecorder } from "./moveRecorder";

/** Records moves where nothing is drawn, such as in a thread beside the page, from models it reads for itself. Each body is measured once. */
export class RecordingDesk {
  private readonly scene: Scene;
  private readonly library: ModelLibrary;
  private readonly recorders = new Map<string, Promise<MoveRecorder>>();

  constructor(read: ReadModel) {
    this.scene = new EngineScene(new NullEngine());
    this.library = new ModelLibrary(this.scene, read, openBody);
  }

  async record({ model, lent, clips, leftOut, still }: MovesAsked): Promise<RecordedMoves> {
    const [recorder, lender] = await Promise.all([this.recorderOf(model, leftOut), lent && this.library.get(lent.model)]);
    return atOnce(recorder.record({ clips, still, lent: lent && lender && { groups: lender.animationGroups, after: lent.after } }));
  }

  dispose(): void {
    this.scene.getEngine().dispose();
  }

  private recorderOf(model: string, leftOut: ReadonlySet<string>): Promise<MoveRecorder> {
    const name = JSON.stringify([model, ...[...leftOut].toSorted()]);
    const known = this.recorders.get(name);
    if (known) return known;
    const recorder = this.library.get(model).then((container) => new MoveRecorder(model, container, this.scene, leftOut));
    this.recorders.set(name, recorder);
    // What couldn't be read once may be there the next time it is asked for.
    recorder.catch(() => this.recorders.delete(name));
    return recorder;
  }
}

/** A model as far as its moves go: nobody sees it, so what it is painted with is left out. */
function openBody(bytes: ArrayBufferView, scene: Scene): Promise<AssetContainer> {
  return LoadAssetContainerAsync(bytes, scene, { pluginExtension: ".glb", pluginOptions: { gltf: { animationStartMode: GLTFLoaderAnimationStartMode.NONE, skipMaterials: true } } });
}
