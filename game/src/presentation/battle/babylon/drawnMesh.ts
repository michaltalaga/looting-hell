import type { Mesh } from "@babylonjs/core";
import type { DrawnPart } from "../../engine/drawnPart";
import type { Colour } from "../../space/colour";
import { Matrix } from "../../space/matrix";
import { showing } from "./bakedRows";
import type { InstanceBatches } from "./instanceBatches";
import { partName } from "./modelPieces";

/** A mesh drawn as many times over as is asked, all in one go; by itself it isn't seen. */
export class DrawnMesh implements DrawnPart {
  readonly mesh: Mesh;
  readonly name: string;
  /** Where the mesh sits in its model; it keeps glTF's mirror, which its copies can't carry. */
  readonly world: Matrix;
  private readonly worldInverse: Matrix;
  private readonly batches: InstanceBatches;

  constructor(mesh: Mesh, batches: InstanceBatches) {
    this.mesh = mesh;
    this.name = partName(mesh);
    this.world = Matrix.of(mesh.computeWorldMatrix(true));
    this.worldInverse = Matrix.Invert(this.world);
    this.batches = batches;
    mesh.isVisible = false;
    mesh.alwaysSelectAsActiveMesh = true;
    mesh.isPickable = false;
  }

  draw(at: Matrix, colour?: Colour, row = 0): void {
    this.batches.of(this.mesh, { colours: colour !== undefined }).add(at.multiply(this.worldInverse), colour, showing(row));
  }
}
