import { Mesh } from "@babylonjs/core";
import type { Material, Scene } from "@babylonjs/core";
import type { LiquidKind } from "../../../../domain/model/battlefield";
import type { LiquidSheet } from "./liquidSheet";

/** Drawn before everything else see-through that lies on the ground, such as the grid's lines and its lit cells, and after the smoke behind the board. */
const DRAWN_FIRST = 1;

/** The liquids of a scene, drawn: a mesh for each kind, in the material a look has for it. */
export class LiquidView {
  private readonly scene: Scene;
  private readonly materialOf: (kind: LiquidKind) => Material;
  private meshes: Mesh[] = [];

  constructor(scene: Scene, materialOf: (kind: LiquidKind) => Material) {
    this.scene = scene;
    this.materialOf = materialOf;
  }

  get drawn(): readonly Mesh[] {
    return this.meshes;
  }

  /** Draws these in place of those before. */
  show(sheets: ReadonlyMap<LiquidKind, LiquidSheet>): void {
    this.dispose();
    this.meshes = [...sheets].map(([kind, sheet]) => {
      const mesh = new Mesh(`liquid ${kind}`, this.scene);
      sheet.applyTo(mesh);
      mesh.material = this.materialOf(kind);
      mesh.receiveShadows = true;
      mesh.isPickable = false;
      mesh.alphaIndex = DRAWN_FIRST;
      return mesh;
    });
  }

  dispose(): void {
    for (const mesh of this.meshes) mesh.dispose();
    this.meshes = [];
  }
}
