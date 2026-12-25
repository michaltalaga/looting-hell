import { PBRMaterial, TransformNode, Vector3 } from "@babylonjs/core";
import type { AbstractMesh, BaseTexture, Mesh, Scene } from "@babylonjs/core";
import type { FighterDress } from "../../battle/babylon/fighterCrowd";
import { takeLights } from "../../battle/babylon/lightCap";
import type { ModelLibrary } from "../../battle/babylon/modelLibrary";
import type { Standing } from "../road/ground";

/** How many lights shine on the camp's things at once: the sky's, the moon's, the gate's and the gathering place's. */
export const LIGHTS = 4;
/** How strongly things mirror what is round them: enough for metal not to turn black. */
const MIRRORED = 0.45;
/** How brightly windows and coals shine, of what their pictures say: at full strength they would blind out what is round them. */
const GLOWING = 0.6;
/** How far a thing sinks into the ground, in metres, so that no edge of it hangs over a slope. */
const SUNK = 0.04;

/** A thing to put in the camp: which model, where, how high the ground is there, and how many times its size. */
export interface Thing extends Standing {
  readonly model: string;
  readonly height: number;
  readonly scale?: number;
}

/** A thing in the camp, by what it was asked for as. */
interface Placed {
  readonly key: string;
  readonly node: TransformNode;
  /** Its highest point, in the world: the ground until its model has loaded. */
  top: number;
}

/** What stands still in the camp: buildings, scenery, beds. A model loads once however many times it is put down. */
export class CampModels {
  private readonly scene: Scene;
  private readonly library: ModelLibrary;
  private readonly surroundings: BaseTexture;
  private readonly changed: () => void;
  private readonly light: Pick<FighterDress, "held"> | null;
  private readonly things = new Map<string, Placed>();
  private readonly meshes = new Map<Placed, readonly AbstractMesh[]>();
  private readonly loads = new Set<Promise<void>>();

  /** `surroundings`: what metal mirrors; `changed`: called whenever what stands in the camp has changed; `light`: a light of their own for things that need one. */
  constructor(scene: Scene, library: ModelLibrary, surroundings: BaseTexture, changed: () => void, light: Pick<FighterDress, "held"> | null = null) {
    this.scene = scene;
    this.library = library;
    this.surroundings = surroundings;
    this.changed = changed;
    this.light = light;
  }

  /** Puts a thing down under this name, in place of what stood there; the same thing again changes nothing. */
  place(name: string, thing: Thing): void {
    const key = JSON.stringify(thing);
    if (this.things.get(name)?.key === key) return;
    this.remove(name);
    const node = new TransformNode(name, this.scene);
    node.position.set(thing.x, thing.height - SUNK, thing.z);
    node.rotation.y = turnOf(thing.turn);
    node.scaling.setAll(thing.scale ?? 1);
    const placed: Placed = { key, node, top: thing.height };
    this.things.set(name, placed);
    const load = this.load(placed, thing.model).finally(() => this.loads.delete(load));
    this.loads.add(load);
  }

  remove(name: string): void {
    const placed = this.things.get(name);
    if (!placed) return;
    this.things.delete(name);
    this.meshes.delete(placed);
    placed.node.dispose();
    this.changed();
  }

  /** Takes away everything whose name this refuses. */
  keepOnly(kept: (name: string) => boolean): void {
    for (const name of [...this.things.keys()]) if (!kept(name)) this.remove(name);
  }

  /** The highest point of a thing. */
  topOf(name: string): number | null {
    return this.things.get(name)?.top ?? null;
  }

  /** The room a thing takes, in the world. */
  boundsOf(name: string): { readonly min: Vector3; readonly max: Vector3 } | null {
    return this.things.get(name)?.node.getHierarchyBoundingVectors(true) ?? null;
  }

  get loading(): boolean {
    return this.loads.size > 0;
  }

  get casters(): readonly AbstractMesh[] {
    return [...this.meshes.values()].flat();
  }

  private async load(placed: Placed, model: string): Promise<void> {
    try {
      const container = await this.library.get(model);
      if (placed.node.isDisposed()) return;
      const { rootNodes, animationGroups } = container.instantiateModelsToScene((name) => name, false, { doNotInstantiate: true });
      for (const group of animationGroups) group.dispose();
      for (const root of rootNodes) root.parent = placed.node;
      const meshes = placed.node.getChildMeshes();
      for (const mesh of meshes) this.dress(mesh);
      this.meshes.set(placed, meshes);
      placed.top = placed.node.getHierarchyBoundingVectors(true).max.y;
      this.changed();
    } catch (error) {
      console.warn(`${model} couldn't be put in the camp`, error);
    }
  }

  private dress(mesh: AbstractMesh): void {
    mesh.isPickable = false;
    mesh.receiveShadows = true;
    mesh.freezeWorldMatrix();
    this.light?.held(mesh as Mesh);
    if (!(mesh.material instanceof PBRMaterial)) return;
    mesh.material.reflectionTexture = this.surroundings;
    mesh.material.environmentIntensity = MIRRORED;
    takeLights(mesh.material, LIGHTS);
    mesh.material.emissiveIntensity = GLOWING;
  }
}

/** A turn as Babylon counts it, in radians: 0 faces +Z, away from the viewer. */
export function turnOf(turn: number): number {
  return Math.PI - (turn * Math.PI) / 180;
}

/** A place on the ground as a point of the scene. */
export function pointAt({ x, z }: { readonly x: number; readonly z: number }, height: number): Vector3 {
  return new Vector3(x, height, z);
}
