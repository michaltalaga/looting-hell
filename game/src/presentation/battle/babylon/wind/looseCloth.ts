import type { AbstractMesh, Mesh } from "@babylonjs/core";
import { fractionOf } from "../../fraction";

/** What each corner of a mesh carries for the wind: the level way its cloth streams to or swings (x and z), how far the corner is from where the cloth is held, in metres, below 0 where it hangs from its top, and a moment of the cloth's own. */
export const WIND = "wind";
/** How many numbers that is. */
export const WIND_WIDE = 4;
const FAR = 2;

const CM_PER_METRE = 100;

/** A line of the note a model has on its loose cloths (`pipeline/camp/wind.py`): its first corner, the way it streams or swings, whether it streams from its side, and how far each of its corners is from where it is held, in centimetres. */
type Line = readonly [first: number, x: number, z: number, streams: 0 | 1, far: readonly number[]];

const clothsOf = (mesh: AbstractMesh): readonly Line[] => (mesh.metadata as { gltf?: { extras?: { wind?: readonly Line[] } } } | null)?.gltf?.extras?.wind ?? [];

/** Lets go of the flags, banners and rags of a mesh, if its model says it has any, for the wind to move; says whether there were. */
export function loosenCloth(mesh: Mesh): boolean {
  const cloths = clothsOf(mesh);
  if (cloths.length === 0) return false;
  const held = new Float32Array(mesh.getTotalVertices() * WIND_WIDE);
  for (const [first, x, z, streams, far] of cloths) {
    const own = fractionOf(`${mesh.name} ${first}`) * 2 * Math.PI;
    far.forEach((cm, index) => held.set([x, z, (streams ? cm : -cm) / CM_PER_METRE, own], (first + index) * WIND_WIDE));
  }
  mesh.setVerticesData(WIND, held, false, WIND_WIDE);
  return true;
}

/** Shortens how far a corner is from where its cloth is held, as while the cloth is still rolled up. */
export const heldNearer = (corner: Float32Array, share: number): Float32Array => corner.map((value, index) => (index === FAR ? value * share : value));
