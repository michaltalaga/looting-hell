import { Matrix, Vector3 } from "@babylonjs/core";
import type { BakedBody } from "../../../src/presentation/battle/babylon/bakedBody";

const INFLUENCES = [0, 1, 2, 3];

/** A point of a body's skin or clothes, and which bones move it by how much. */
export interface SkinPoint {
  /** Where it is as it is drawn in a row of the body's clips. */
  readonly at: (row: number) => Vector3;
  readonly shares: ReadonlyMap<string, number>;
}

/** Every point of a body's skin and clothes, of the parts shown, as the graphics card puts it. */
export function skinOf({ parts, skeleton }: BakedBody, show: readonly string[]): readonly SkinPoint[] {
  const names = new Map(skeleton.bones.map((bone) => [bone.getIndex(), bone.name.replace(/^baked /, "")]));
  return parts.filter(({ name }) => show.includes(name)).flatMap(({ mesh, manager, world }) => {
    const texture = manager.texture!;
    const recorded = texture.getInternalTexture()!._bufferView as Float32Array;
    const floats = texture.getSize().width * 4;
    const [corners, bones, weights] = ["position", "matricesIndices", "matricesWeights"].map((kind) => mesh.getVerticesData(kind)!) as [Float32Array, Float32Array, Float32Array];
    return Array.from({ length: corners.length / 3 }, (_, corner): SkinPoint => {
      const modelled = Vector3.FromArray(corners, corner * 3);
      const movers = INFLUENCES.map((place) => ({ bone: bones[corner * 4 + place]!, share: weights[corner * 4 + place]! })).filter(({ share }) => share > 0);
      return {
        at: (row) => Vector3.TransformCoordinates(movers.reduce((sum, { bone, share }) => sum.addInPlace(Vector3.TransformCoordinates(modelled, Matrix.FromArray(recorded, row * floats + bone * 16)).scaleInPlace(share)), new Vector3()), world),
        shares: new Map(movers.map(({ bone, share }) => [names.get(bone) ?? "", share])),
      };
    });
  });
}
