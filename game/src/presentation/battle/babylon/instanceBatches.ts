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

  /** The batch of a mesh, made as it is first drawn, with colours or without for good; it carries which row to show for a mesh that baked rows move. */
  of(mesh: Mesh, { colours }: { readonly colours: boolean }): InstanceBatch {
    const batch = this.batches.get(mesh) ?? new InstanceBatch(mesh, { colours, settings: mesh.bakedVertexAnimationManager !== null });
    this.batches.set(mesh, batch);
    return batch;
  }

  dispose(): void {
    for (const mesh of this.batches.keys()) mesh.dispose();
    this.batches.clear();
  }
}
