import { TransformNode, Vector3 } from "@babylonjs/core";
import type { AbstractMesh, Mesh, Scene } from "@babylonjs/core";
import type { ModelLibrary } from "../../battle/babylon/modelLibrary";
import type { Standing } from "../road/ground";
import type { CampDress } from "./campDrawing";
import { furthestOut } from "./outline";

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
  /** Its points furthest out, in the world, found once they are asked for; none until its model has loaded. */
  outline: readonly Vector3[] | null;
}

/** What stands still in the camp: buildings, scenery, beds. A model loads once however many times it is put down. */
export class CampModels {
  private readonly scene: Scene;
  private readonly library: ModelLibrary;
  private readonly dress: Pick<CampDress, "still">;
  private readonly changed: () => void;
  private readonly things = new Map<string, Placed>();
  private readonly meshes = new Map<Placed, readonly AbstractMesh[]>();
  private readonly loads = new Set<Promise<void>>();

  /** `changed`: called whenever what stands in the camp has changed. */
  constructor(scene: Scene, library: ModelLibrary, dress: Pick<CampDress, "still">, changed: () => void) {
    this.scene = scene;
    this.library = library;
    this.dress = dress;
    this.changed = changed;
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
    const placed: Placed = { key, node, top: thing.height, outline: [] };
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

  /** The points of a thing furthest out on every side: what it covers, from wherever it is seen. None until its model has loaded. */
  outlineOf(name: string): readonly Vector3[] {
    const placed = this.things.get(name);
    if (!placed) return [];
    placed.outline ??= furthestOut(this.meshes.get(placed) ?? []);
    return placed.outline;
  }

  /** The room a thing takes, in the world. */
  boundsOf(name: string): { readonly min: Vector3; readonly max: Vector3 } | null {
    return this.things.get(name)?.node.getHierarchyBoundingVectors(true) ?? null;
  }

  get loading(): boolean {
    return this.loads.size > 0;
  }

  get drawn(): readonly AbstractMesh[] {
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
      for (const mesh of meshes) {
        mesh.isPickable = false;
        mesh.freezeWorldMatrix();
        if (mesh.getTotalVertices() > 0) this.dress.still(mesh as Mesh);
      }
      this.meshes.set(placed, meshes);
      placed.top = placed.node.getHierarchyBoundingVectors(true).max.y;
      placed.outline = null;
      this.changed();
    } catch (error) {
      console.warn(`${model} couldn't be put in the camp`, error);
    }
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
