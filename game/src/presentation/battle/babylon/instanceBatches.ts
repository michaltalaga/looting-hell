import type { Mesh } from "@babylonjs/core";
import { InstanceBatch } from "./instanceBatch";

/** Meshes drawn many times over, each in one go: refilled every frame between `begin` and `finish`, and hidden while nobody shows them. */
export class InstanceBatches {
  private readonly batches = new Map<Mesh, InstanceBatch>();

  get meshes(): readonly Mesh[] {
    return [...this.batches.keys()];
  }

  begin(): void {
    for (const batch of this.batches.values()) batch.begin();
  }

  finish(): void {
    for (const batch of this.batches.values()) batch.finish();
  }

  /** The batch of a mesh, made as it is first drawn. */
  of(mesh: Mesh, carries: { readonly colours: boolean; readonly settings: boolean }): InstanceBatch {
    const batch = this.batches.get(mesh) ?? new InstanceBatch(mesh, carries);
    this.batches.set(mesh, batch);
    return batch;
  }

  dispose(): void {
    for (const mesh of this.batches.keys()) mesh.dispose();
    this.batches.clear();
  }
}
