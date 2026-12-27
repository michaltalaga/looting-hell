import { Bone, CreateCylinder, Matrix, NullEngine, Quaternion, Scene, Skeleton, TransformNode, Vector3 } from "@babylonjs/core";
import type { AbstractMesh } from "@babylonjs/core";

/** Something round about an upright line, in metres: from one height to another, so far to the side and the front, and how wide it is. */
export interface Flesh {
  readonly from: number;
  readonly to: number;
  readonly x?: number;
  readonly z?: number;
  readonly top: number;
  readonly bottom?: number;
}

/** A body put together for a test out of joints and round flesh, held by hand. */
export class MadeBody {
  readonly meshes: AbstractMesh[] = [];
  readonly nodes = new Map<string, TransformNode>();
  readonly skeleton: Skeleton;
  private readonly engine = new NullEngine();
  private readonly scene = new Scene(this.engine);

  constructor() {
    this.skeleton = new Skeleton("body", "body", this.scene);
  }

  /** Adds a joint at this place of the body as it stands. */
  joint(name: string, at: Vector3, parent: string | null): void {
    const above = parent === null ? null : this.skeleton.bones.find((bone) => bone.name === parent)!;
    const from = above ? Matrix.Invert(above.getAbsoluteInverseBindMatrix()).getTranslation() : Vector3.Zero();
    const bone = new Bone(name, this.skeleton, above, Matrix.Translation(at.x - from.x, at.y - from.y, at.z - from.z));
    const node = new TransformNode(name, this.scene);
    node.parent = parent === null ? null : this.nodes.get(parent)!;
    node.position = at.subtract(from);
    node.rotationQuaternion = Quaternion.Identity();
    bone.linkTransformNode(node);
    this.nodes.set(name, node);
    node.computeWorldMatrix(true);
  }

  /** Adds something round that one bone moves. */
  flesh(bone: string, { from, to, x = 0, z = 0, top, bottom = top }: Flesh): void {
    const mesh = CreateCylinder(bone, { height: from - to, diameterTop: top, diameterBottom: bottom, tessellation: 32, subdivisions: 24 }, this.scene);
    mesh.position.set(x, (from + to) / 2, z);
    mesh.bakeCurrentTransformIntoVertices();
    const corners = mesh.getTotalVertices();
    const index = this.skeleton.bones.findIndex(({ name }) => name === bone);
    mesh.setVerticesData("matricesIndices", Array.from({ length: corners }, () => [index, 0, 0, 0]).flat());
    mesh.setVerticesData("matricesWeights", Array.from({ length: corners }, () => [1, 0, 0, 0]).flat());
    mesh.skeleton = this.skeleton;
    this.meshes.push(mesh);
  }

  placeOf(name: string): Vector3 {
    return this.nodes.get(name)!.getAbsolutePosition().clone();
  }

  /** Works out where all of it is, parents first, after joints have been turned or moved. */
  place(): void {
    for (const node of this.nodes.values()) node.computeWorldMatrix(true);
  }

  dispose(): void {
    this.scene.dispose();
    this.engine.dispose();
  }
}
