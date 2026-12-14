import type { Matrix, Mesh } from "@babylonjs/core";

/** Per-instance attribute read by the blended baked-animation shader (see vatShaders.ts). */
export const VAT_ATTRIBUTE = "bakedVertexAnimationSettingsInstanced";

const MATRIX_FLOATS = 16;
const VAT_FLOATS = 4;
const INITIAL_CAPACITY = 32;

/**
 * Draws many copies of one or more meshes in a single draw call each, using
 * thin instances. The meshes share one CPU-side buffer: fill it every frame
 * with begin(), add() per visible copy, and end().
 *
 * The meshes must be placed by add() alone, so their own culling is turned off;
 * the caller decides what is visible.
 */
export class InstanceBatch {
  private capacity = 0;
  private count = 0;
  private matrices = new Float32Array(0);
  private vat: Float32Array | null;

  constructor(
    private readonly meshes: Mesh[],
    withAnimation = false,
  ) {
    this.vat = withAnimation ? new Float32Array(0) : null;
    for (const mesh of meshes) {
      mesh.alwaysSelectAsActiveMesh = true;
      mesh.doNotSyncBoundingInfo = true;
      mesh.isPickable = false;
    }
    this.grow(INITIAL_CAPACITY);
    this.end();
  }

  begin(): void {
    this.count = 0;
  }

  /** `rowA`, `rowB`, `weightB` choose and blend two baked animation frames. */
  add(world: Matrix, rowA = 0, rowB = 0, weightB = 0): void {
    if (this.count === this.capacity) this.grow(this.capacity * 2);
    world.copyToArray(this.matrices, this.count * MATRIX_FLOATS);
    if (this.vat) {
      const o = this.count * VAT_FLOATS;
      this.vat[o] = rowA;
      this.vat[o + 1] = rowB;
      this.vat[o + 2] = weightB;
    }
    this.count++;
  }

  end(): void {
    for (const mesh of this.meshes) {
      // A mesh with zero thin instances would draw its source copy instead.
      mesh.setEnabled(this.count > 0);
      if (this.count === 0) continue;
      mesh.thinInstanceCount = this.count;
      mesh.thinInstanceBufferUpdated("matrix");
      if (this.vat) mesh.thinInstanceBufferUpdated(VAT_ATTRIBUTE);
    }
  }

  private grow(capacity: number): void {
    const matrices = new Float32Array(capacity * MATRIX_FLOATS);
    matrices.set(this.matrices);
    this.matrices = matrices;
    if (this.vat) {
      const vat = new Float32Array(capacity * VAT_FLOATS);
      vat.set(this.vat);
      this.vat = vat;
    }
    this.capacity = capacity;
    for (const mesh of this.meshes) {
      mesh.thinInstanceSetBuffer("matrix", this.matrices, MATRIX_FLOATS, false);
      if (this.vat) mesh.thinInstanceSetBuffer(VAT_ATTRIBUTE, this.vat, VAT_FLOATS, false);
    }
  }
}
