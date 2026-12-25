import type { AbstractMesh } from "@babylonjs/core";
import { WAYS } from "../../campMoments";
import type { Way } from "../../campMoments";

/** Three numbers along a model's axes: x, y up, z to its front. */
export type Triple = readonly [number, number, number];

/** A piece as it stood in the building at the level below: which of its pieces it was, how far off it stood, in metres, and how many times as large. */
export interface Stood {
  readonly piece: number;
  readonly by: Triple;
  readonly size: number;
}

/** One of the pieces a building is put up from. */
export interface Piece {
  readonly way: Way;
  /** Its corners among the model's: the first, and how many. */
  readonly first: number;
  readonly corners: number;
  /** When its turn comes, from 0 to 1. */
  readonly turn: number;
  readonly stood: Stood | null;
}

/** A line of the note a building's model has on its pieces: way, corners, turn and, for one that stood in the level below, its place there. */
type Line = readonly [Way, number, number, (readonly [number, number, number, number, number])?];

/** The pieces a model says it is put up from; one that says nothing, or something that doesn't fit it, is one piece. */
export function piecesOf(mesh: AbstractMesh): readonly Piece[] {
  const total = mesh.getTotalVertices();
  const note = (mesh.metadata as { gltf?: { extras?: { raising?: readonly Line[] } } } | null)?.gltf?.extras?.raising ?? [];
  let first = 0;
  const pieces = note.map(([way, corners, turn, stood]): Piece => {
    const piece = { way, first, corners, turn, stood: stood ? { piece: stood[0], by: [stood[1], stood[2], stood[3]] as const, size: stood[4] } : null };
    first += corners;
    return piece;
  });
  return first === total && pieces.every(({ way }) => WAYS.includes(way)) ? pieces : [{ way: "rise", first: 0, corners: total, turn: 0, stood: null }];
}
