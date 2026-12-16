import { describe, expect, it } from "vitest";
import { compact, splitTriangles, vertexOwners } from "../../../../../src/presentation/battle/babylon/physics/pieceSplit.ts";

describe("vertexOwners", () => {
  it("gives each vertex to the part carrying the bone that weighs most on it", () => {
    const boneOwner = Int32Array.from([0, 0, 1, 2]);
    const indices = [0, 2, 3, 0, 0, 1, 3, 0];
    const weights = [0.2, 0.7, 0.1, 0, 0.1, 0.3, 0.6, 0];
    expect([...vertexOwners(indices, weights, boneOwner)]).toEqual([1, 2]);
  });
});

describe("splitTriangles", () => {
  it("gives a triangle to the part most of its corners belong to, else to its first corner's", () => {
    const owners = Int32Array.from([0, 0, 1, 1, 2]);
    const byPart = splitTriangles([0, 1, 2, 2, 3, 0, 4, 0, 2], owners, 3);
    expect(byPart).toEqual([[0, 1, 2], [2, 3, 0], [4, 0, 2]]);
  });
});

describe("compact", () => {
  it("keeps only the vertices the triangles use, renumbered in the order they first appear", () => {
    const piece = compact([7, 3, 9, 3, 9, 12]);
    expect([...piece.source]).toEqual([7, 3, 9, 12]);
    expect([...piece.indices]).toEqual([0, 1, 2, 1, 2, 3]);
  });
});
