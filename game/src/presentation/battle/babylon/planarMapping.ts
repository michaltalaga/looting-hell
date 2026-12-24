import { Matrix, Vector3, VertexData } from "@babylonjs/core";

/** A face whose level direction is shorter than this lies flat (it faces up or down), and is mapped across x and z. */
const LIES_FLAT = 0.1;

/**
 * The same shape with texture coordinates in metres, each triangle mapped flat onto its own plane: u runs level
 * along it and v up it (up the slope, on a roof), so courses of stone or tile stay level. Triangles share no
 * corners afterwards, so a rounded shape's triangles don't pull each other's textures askew.
 * `toMetres` takes the shape's own space to metres where they differ, such as a model's scale.
 */
export function planarMapped(data: VertexData, toMetres: Matrix = Matrix.Identity()): VertexData {
  const positions = data.positions ?? [];
  const normals = data.normals ?? [];
  // A shape whose corners aren't listed takes them as they come.
  const indices = data.indices?.length ? data.indices : Array.from({ length: positions.length / 3 }, (_, index) => index);
  const mapped = { positions: [] as number[], normals: [] as number[], uvs: [] as number[] };
  for (let first = 0; first + 2 < indices.length; first += 3) {
    const corners = [indices[first], indices[first + 1], indices[first + 2]] as [number, number, number];
    const [a, b, c] = corners.map((corner) => Vector3.TransformCoordinates(Vector3.FromArray(positions, corner * 3), toMetres)) as [Vector3, Vector3, Vector3];
    const { across, up } = planeAxes(Vector3.Cross(b.subtract(a), c.subtract(a)));
    corners.forEach((corner, index) => {
      const metres = [a, b, c][index] as Vector3;
      mapped.positions.push(...positions.slice(corner * 3, corner * 3 + 3));
      mapped.normals.push(...normals.slice(corner * 3, corner * 3 + 3));
      mapped.uvs.push(Vector3.Dot(metres, across), Vector3.Dot(metres, up));
    });
  }
  const result = new VertexData();
  result.positions = mapped.positions;
  result.uvs = mapped.uvs;
  result.indices = mapped.positions.map((_, index) => index).slice(0, mapped.positions.length / 3);
  result.normals = mapped.normals.length === mapped.positions.length ? mapped.normals : [];
  if (result.normals.length === 0) VertexData.ComputeNormals(result.positions, result.indices, result.normals);
  return result;
}

/** A plane's level direction (across) and its direction up the plane, for a face facing this way. */
function planeAxes(facing: Vector3): { across: Vector3; up: Vector3 } {
  const normal = facing.normalizeToNew();
  const level = Vector3.Cross(Vector3.Up(), normal);
  const across = level.length() < LIES_FLAT ? Vector3.Right() : level.normalize();
  return { across, up: Vector3.Cross(normal, across).normalize() };
}
