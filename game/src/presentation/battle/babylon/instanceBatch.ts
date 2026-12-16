import type { Color3, Matrix, Mesh } from "@babylonjs/core";

const FLOATS_PER_MATRIX = 16;

/** One mesh's thin instances, refilled every frame into buffers that grow when they must. */
export class InstanceBatch {
  readonly mesh: Mesh;
  private matrices: Float32Array<ArrayBuffer> = new Float32Array(0);
  private colours: Float32Array<ArrayBuffer> | null = null;
  private settings: Float32Array<ArrayBuffer> | null = null;
  private count = 0;

  constructor(mesh: Mesh, carries: { readonly colours: boolean; readonly settings: boolean }) {
    this.mesh = mesh;
    // Batched meshes are always drawn, so their bounds are never needed.
    mesh.doNotSyncBoundingInfo = true;
    mesh.alwaysSelectAsActiveMesh = true;
    if (carries.colours) this.colours = new Float32Array(0);
    if (carries.settings) this.settings = new Float32Array(0);
  }

  begin(): void {
    this.count = 0;
  }

  /** One more instance: where it is, its colour and its animation settings, where the batch carries them. */
  add(matrix: Matrix, colour?: Color3, setting?: readonly [number, number, number, number]): void {
    if (this.count * FLOATS_PER_MATRIX >= this.matrices.length) this.grow();
    matrix.copyToArray(this.matrices, this.count * FLOATS_PER_MATRIX);
    if (this.colours && colour) this.colours.set([colour.r, colour.g, colour.b, 1], this.count * 4);
    if (this.settings && setting) this.settings.set(setting, this.count * 4);
    this.count += 1;
  }

  finish(): void {
    // The count first: only that many instances are uploaded.
    this.mesh.thinInstanceCount = this.count;
    this.mesh.thinInstanceBufferUpdated("matrix");
    if (this.colours) this.mesh.thinInstanceBufferUpdated("color");
    if (this.settings) this.mesh.thinInstanceBufferUpdated("bakedVertexAnimationSettingsInstanced");
    this.mesh.isVisible = this.count > 0;
  }

  private grow(): void {
    const capacity = Math.max(8, (this.matrices.length / FLOATS_PER_MATRIX) * 2);
    this.matrices = resized(this.matrices, capacity * FLOATS_PER_MATRIX);
    this.mesh.thinInstanceSetBuffer("matrix", this.matrices, FLOATS_PER_MATRIX, false);
    if (this.colours) {
      this.colours = resized(this.colours, capacity * 4);
      this.mesh.thinInstanceSetBuffer("color", this.colours, 4, false);
    }
    if (this.settings) {
      this.settings = resized(this.settings, capacity * 4);
      this.mesh.thinInstanceSetBuffer("bakedVertexAnimationSettingsInstanced", this.settings, 4, false);
    }
  }
}

function resized(array: Float32Array, length: number): Float32Array<ArrayBuffer> {
  const bigger = new Float32Array(length);
  bigger.set(array);
  return bigger;
}
