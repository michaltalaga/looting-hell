import type { Color3, Color4, Mesh } from "@babylonjs/core";
import type { Colour } from "../../space/colour";
import { WHITE } from "../../space/colour";
import type { Place } from "../../space/matrix";
import { Matrix, spotIn } from "../../space/matrix";
import type { Vector3 } from "../../space/vector3";
import { showing } from "./bakedRows";
import { keepsOwnPlaces } from "./ownPlaces";

const FLOATS_PER_MATRIX = 16;
/** A mesh whose corners are moved by baked rows is as made in the first one, unless it is said which to show. */
const AS_MADE = showing(0);
/** Which batch fills a mesh's instances. */
const BATCHES = new WeakMap<Mesh, InstanceBatch>();

/** Where the first of a batched mesh's instances stands now; null where there is none. */
export const firstStandsAt = (mesh: Mesh): Vector3 | null => BATCHES.get(mesh)?.first ?? null;

/** One mesh's thin instances, refilled every frame into buffers that grow when they must. */
export class InstanceBatch {
  readonly mesh: Mesh;
  private matrices: Float32Array<ArrayBuffer> = new Float32Array(0);
  private colours: Float32Array<ArrayBuffer> | null = null;
  private settings: Float32Array<ArrayBuffer> | null = null;
  private count = 0;

  constructor(mesh: Mesh, carries: { readonly colours: boolean; readonly settings: boolean }) {
    this.mesh = mesh;
    BATCHES.set(mesh, this);
    keepsOwnPlaces(mesh);
    // Batched meshes are always drawn, so their bounds are never needed.
    mesh.doNotSyncBoundingInfo = true;
    mesh.alwaysSelectAsActiveMesh = true;
    if (carries.colours) this.colours = new Float32Array(0);
    if (carries.settings) this.settings = new Float32Array(0);
  }

  get first(): Vector3 | null {
    return this.count === 0 ? null : spotIn(Matrix.FromArray(this.matrices).getTranslation(), this.mesh.getWorldMatrix());
  }

  begin(): void {
    this.count = 0;
  }

  /** One more instance: where it is, its colour (opaque unless it says otherwise) and its animation settings (as made unless they say otherwise), where the batch carries them. */
  add({ m }: Place, colour: Colour | Color3 | Color4 = WHITE, setting?: readonly [number, number, number, number]): void {
    if (this.count * FLOATS_PER_MATRIX >= this.matrices.length) this.grow();
    this.matrices.set(m, this.count * FLOATS_PER_MATRIX);
    this.colours?.set("r" in colour ? [...colour.asArray(), 1].slice(0, 4) : [...colour, 1], this.count * 4);
    this.settings?.set(setting ?? AS_MADE, this.count * 4);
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
