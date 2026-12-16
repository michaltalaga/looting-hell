import { BakedVertexAnimationManager, Constants, RawTexture, Texture } from "@babylonjs/core";
import type { Mesh, Scene } from "@babylonjs/core";
import type { WornPart } from "./effectsCrowd.ts";

const FLOATS_PER_MATRIX = 16;
const FLOATS_PER_PIXEL = 4;
const IDENTITY = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

/**
 * Draws many fighters' remains in a few draw calls: one per mesh, each fighter a thin instance.
 * The shader reads each fighter's pose from its own row of one texture (a slot), so moving a
 * fighter costs writing its row, not a draw.
 */
export class PoseLayer {
  /** The pose texture's data: one row per slot. Write a row, then call `rowsChanged`. */
  readonly rows: Float32Array;
  readonly floatsPerRow: number;
  readonly meshes: readonly Mesh[];
  private readonly texture: RawTexture;
  private readonly manager: BakedVertexAnimationManager;
  private readonly occupants: (readonly WornPart[] | undefined)[];
  private readonly freeSlots: number[];
  private instancesChanged = false;
  private textureChanged = false;

  /** `meshes`: one per part, in the body's part order, skinned so their bone indices pick matrices from a row. */
  constructor(scene: Scene, meshes: readonly Mesh[], floatsPerRow: number, slots: number) {
    this.meshes = meshes;
    this.floatsPerRow = floatsPerRow;
    this.rows = new Float32Array(floatsPerRow * slots);
    this.texture = RawTexture.CreateRGBATexture(this.rows, floatsPerRow / FLOATS_PER_PIXEL, slots, scene, false, false, Texture.NEAREST_NEAREST, Constants.TEXTURETYPE_FLOAT);
    this.manager = new BakedVertexAnimationManager(scene);
    this.manager.texture = this.texture;
    this.occupants = Array.from({ length: slots }, () => undefined);
    this.freeSlots = Array.from({ length: slots }, (_, slot) => slots - 1 - slot);
    for (const mesh of meshes) {
      mesh.bakedVertexAnimationManager = this.manager;
      mesh.alwaysSelectAsActiveMesh = true;
      mesh.isPickable = false;
      mesh.setEnabled(false);
    }
  }

  /** A slot nobody uses, or undefined when all are taken. */
  takeSlot(wears: readonly WornPart[]): number | undefined {
    const slot = this.freeSlots.pop();
    if (slot === undefined) return undefined;
    this.occupants[slot] = wears;
    this.instancesChanged = true;
    return slot;
  }

  freeSlot(slot: number): void {
    if (this.occupants[slot] === undefined) return;
    this.occupants[slot] = undefined;
    this.freeSlots.push(slot);
    this.instancesChanged = true;
  }

  get used(): number {
    return this.occupants.length - this.freeSlots.length;
  }

  /** Where a slot's row starts in `rows`. */
  offsetOf(slot: number): number {
    return slot * this.floatsPerRow;
  }

  rowsChanged(): void {
    this.textureChanged = true;
  }

  /** Sends what changed since the last call to the graphics card. Call once a frame. */
  sync(): void {
    if (this.textureChanged) this.texture.update(this.rows);
    this.textureChanged = false;
    if (this.instancesChanged) this.rebuildInstances();
    this.instancesChanged = false;
  }

  dispose(): void {
    for (const mesh of this.meshes) mesh.dispose(false, false);
    this.manager.dispose(true);
  }

  private rebuildInstances(): void {
    for (const [part, mesh] of this.meshes.entries()) {
      const matrices: number[] = [];
      const colors: number[] = [];
      const settings: number[] = [];
      for (const [slot, wears] of this.occupants.entries()) {
        const worn = wears?.find((wear) => wear.part === part);
        if (!worn) continue;
        matrices.push(...IDENTITY);
        colors.push(...worn.color);
        // The shader shows rows start to end at a speed; a fixed row is start = end at speed 0.
        settings.push(slot, slot, 0, 0);
      }
      const count = matrices.length / FLOATS_PER_MATRIX;
      mesh.setEnabled(count > 0);
      if (count === 0) continue;
      mesh.thinInstanceSetBuffer("matrix", new Float32Array(matrices), FLOATS_PER_MATRIX, true);
      mesh.thinInstanceSetBuffer("color", new Float32Array(colors), FLOATS_PER_PIXEL, true);
      mesh.thinInstanceSetBuffer("bakedVertexAnimationSettingsInstanced", new Float32Array(settings), FLOATS_PER_PIXEL, true);
    }
  }
}
