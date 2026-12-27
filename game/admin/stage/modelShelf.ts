import { AnimationGroup } from "@babylonjs/core";
import type { AssetContainer, InstantiatedEntries, Node, Scene, TransformNode } from "@babylonjs/core";
import { openModel } from "../../src/presentation/battle/babylon/modelFile.ts";
import type { ModelLoader } from "./figure.ts";
import { extraOf } from "./modelParts.ts";

/**
 * A model that shares its clips with others holds none of its own: its skeleton's glTF extras name the
 * file they are in, from the model's own folder. The clips move bones of the same names.
 */
const CLIPS_EXTRA = "clips";
/** Stands in for the page's address when finding a shared clips file from a model's: only the path is kept. */
const MODEL_ADDRESS = "http://models.invalid";

/** The files of the models a stage shows, each read once; every figure gets copies of its own. What can't be read is told in `problems`. */
export class ModelShelf {
  private readonly load: ModelLoader;
  private readonly scene: Scene;
  private readonly containers = new Map<string, Promise<AssetContainer>>();

  constructor(load: ModelLoader, scene: Scene) {
    this.load = load;
    this.scene = scene;
  }

  async copyOf(url: string, problems: string[]): Promise<InstantiatedEntries | null> {
    try {
      return (await this.container(url)).instantiateModelsToScene((name) => name, false, { doNotInstantiate: true });
    } catch (error) {
      problems.push(`${url} couldn't be read: ${error instanceof Error ? error.message : String(error)}`);
      return null;
    }
  }

  /** The clips a model shares with others, read once, made to move this copy's bones, by name. None where it names none. */
  async clipsOf(model: string, bones: ReadonlyMap<string, Node>, problems: string[]): Promise<AnimationGroup[]> {
    const named = (await this.container(model)).transformNodes.map(clipsNamedBy).find((name) => name !== undefined);
    if (!named) return [];
    const url = besideModel(model, named);
    let clips: AssetContainer;
    try {
      clips = await this.container(url);
    } catch (error) {
      problems.push(`${url}, the clips ${model} names, couldn't be read: ${error instanceof Error ? error.message : String(error)}`);
      return [];
    }
    return clips.animationGroups.map((group) => {
      const copy = new AnimationGroup(group.name, this.scene);
      for (const { animation, target } of group.targetedAnimations) {
        const bone = bones.get((target as Node).name);
        if (bone) copy.addTargetedAnimation(animation, bone);
      }
      return copy;
    });
  }

  private container(url: string): Promise<AssetContainer> {
    let container = this.containers.get(url);
    if (!container) {
      container = this.load(url).then((bytes) => openModel(bytes, this.scene));
      container.catch(() => this.containers.delete(url));
      this.containers.set(url, container);
    }
    return container;
  }
}

/** The file of clips a node names in its glTF extras, if it names one. */
function clipsNamedBy(node: TransformNode): string | undefined {
  const named = extraOf(node, CLIPS_EXTRA);
  return typeof named === "string" && named !== "" ? named : undefined;
}

/** Where a file a model names, from the model's own folder, is. */
function besideModel(model: string, relative: string): string {
  const found = new URL(relative, new URL(model, MODEL_ADDRESS));
  return found.origin === MODEL_ADDRESS ? found.pathname : found.href;
}
