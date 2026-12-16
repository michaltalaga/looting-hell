import { Matrix, Quaternion, Vector3, VertexData } from "@babylonjs/core";
import { planarMapped } from "./planarMapping";

/** The materials stand-in shapes are drawn with. */
export type SurfaceName = "plaster" | "timber" | "roof" | "stone" | "bark" | "metal" | "glow";

/**
 * A stand-in's geometry, one mesh's worth per material, in the prop's own space: origin at the bottom centre of its
 * footprint, +Z its front. Its texture coordinates are in metres, so a textured surface keeps its scale on any size.
 */
export type Shape = ReadonlyMap<SurfaceName, VertexData>;

type Triple = readonly [number, number, number];

/** Gathers boxes, cylinders and other simple solids, and merges them per material. */
export class ShapeBuilder {
  private readonly parts = new Map<SurfaceName, VertexData[]>();

  /** A box centred here, of this size, turned by these angles (radians). */
  box(surface: SurfaceName, centre: Triple, size: Triple, turn: Triple = [0, 0, 0]): this {
    return this.add(surface, VertexData.CreateBox({ width: size[0], height: size[1], depth: size[2] }), centre, turn);
  }

  /** An upright cylinder centred here, narrowing from its bottom diameter to its top one, turned by these angles. */
  cylinder(surface: SurfaceName, centre: Triple, height: number, bottom: number, top: number, turn: Triple = [0, 0, 0], sides = 8): this {
    return this.add(surface, VertexData.CreateCylinder({ height, diameterBottom: bottom, diameterTop: top, tessellation: sides }), centre, turn);
  }

  /** A pitched roof over a box of this width and depth, rising this high, its ridge running across the width. */
  roof(surface: SurfaceName, base: number, width: number, depth: number, rise: number): this {
    const [w, d] = [width / 2, depth / 2];
    const corners = { a: [-w, base, -d], b: [w, base, -d], c: [w, base, d], e: [-w, base, d], f: [-w, base + rise, 0], g: [w, base + rise, 0] } as const;
    const faces = [
      [corners.a, corners.f, corners.g, corners.b],
      [corners.c, corners.g, corners.f, corners.e],
      [corners.a, corners.e, corners.f],
      [corners.b, corners.g, corners.c],
    ];
    const positions: number[] = [];
    const indices: number[] = [];
    for (const face of faces) {
      const first = positions.length / 3;
      positions.push(...face.flat());
      for (let corner = 1; corner < face.length - 1; corner += 1) indices.push(first, first + corner + 1, first + corner);
    }
    const data = new VertexData();
    data.positions = positions;
    data.indices = indices;
    data.normals = [];
    VertexData.ComputeNormals(positions, indices, data.normals);
    return this.add(surface, data, [0, 0, 0], [0, 0, 0]);
  }

  /** A lumpy stone filling a box of this size, its lumps decided by the seed. */
  lump(surface: SurfaceName, centre: Triple, size: Triple, seed: number): this {
    const data = VertexData.CreateIcoSphere({ radius: 0.5, subdivisions: 1, flat: true });
    const positions = data.positions as number[];
    for (let index = 0; index < positions.length; index += 3) {
      // Corners at the same place move alike, so faces stay closed.
      const key = Math.round((positions[index] as number) * 97) * 31 + Math.round((positions[index + 1] as number) * 89) * 17 + Math.round((positions[index + 2] as number) * 83) + seed;
      const bulge = 0.8 + 0.4 * fraction(key);
      positions[index] = (positions[index] as number) * bulge * size[0];
      positions[index + 1] = ((positions[index + 1] as number) * bulge + 0.5) * size[1];
      positions[index + 2] = (positions[index + 2] as number) * bulge * size[2];
    }
    data.normals = [];
    VertexData.ComputeNormals(positions, data.indices as number[], data.normals);
    return this.add(surface, data, [centre[0], centre[1] - size[1] / 2, centre[2]], [0, 0, 0]);
  }

  build(): Shape {
    return new Map([...this.parts].map(([surface, list]) => {
      const [first, ...rest] = list as [VertexData, ...VertexData[]];
      return [surface, planarMapped(rest.length > 0 ? first.merge(rest, true) : first)];
    }));
  }

  private add(surface: SurfaceName, data: VertexData, centre: Triple, turn: Triple): this {
    data.transform(Matrix.Compose(Vector3.One(), Quaternion.FromEulerAngles(...turn), new Vector3(...centre)));
    this.parts.set(surface, [...(this.parts.get(surface) ?? []), data]);
    return this;
  }
}

/** A repeatable number from 0 to 1 for a whole number: the same key always gives the same number. */
export function fraction(key: number): number {
  let value = Math.imul(key ^ 0x9e3779b9, 0x85ebca6b);
  value = Math.imul(value ^ (value >>> 13), 0xc2b2ae35);
  return ((value ^ (value >>> 16)) >>> 0) / 4_294_967_296;
}
