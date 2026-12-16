const INFLUENCES = 4;

/**
 * Which part each vertex goes with: the part that carries the bone weighing most on it.
 * `boneIndices` and `boneWeights` hold four influences per vertex, as a skinned mesh stores them.
 */
export function vertexOwners(boneIndices: ArrayLike<number>, boneWeights: ArrayLike<number>, boneOwner: Int32Array): Int32Array {
  const count = Math.floor(boneIndices.length / INFLUENCES);
  const owners = new Int32Array(count);
  for (let vertex = 0; vertex < count; vertex++) {
    let heaviest = 0;
    for (let slot = 1; slot < INFLUENCES; slot++) {
      if (boneWeights[vertex * INFLUENCES + slot]! > boneWeights[vertex * INFLUENCES + heaviest]!) heaviest = slot;
    }
    owners[vertex] = boneOwner[boneIndices[vertex * INFLUENCES + heaviest]!]!;
  }
  return owners;
}

/**
 * Splits a mesh's triangles by part. A triangle goes with the part most of its corners go with;
 * when all three differ, with its first corner's.
 */
export function splitTriangles(indices: ArrayLike<number>, owners: Int32Array, partCount: number): number[][] {
  const byPart: number[][] = Array.from({ length: partCount }, () => []);
  for (let at = 0; at + 2 < indices.length; at += 3) {
    const corners = [indices[at]!, indices[at + 1]!, indices[at + 2]!];
    const [a, b, c] = corners.map((corner) => owners[corner]!);
    byPart[b === c ? b! : a!]!.push(...corners);
  }
  return byPart;
}

/** A piece of mesh with only the vertices its triangles use, renumbered from 0. */
export interface Compacted {
  /** For each new vertex, the old vertex it came from. */
  readonly source: Uint32Array;
  readonly indices: Uint32Array;
}

/** Keeps only the vertices `indices` use. */
export function compact(indices: readonly number[]): Compacted {
  const renumber = new Map<number, number>();
  const out = new Uint32Array(indices.length);
  for (const [at, old] of indices.entries()) {
    let fresh = renumber.get(old);
    if (fresh === undefined) {
      fresh = renumber.size;
      renumber.set(old, fresh);
    }
    out[at] = fresh;
  }
  return { source: Uint32Array.from(renumber.keys()), indices: out };
}
