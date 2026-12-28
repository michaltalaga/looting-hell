import type { Matrix } from "../../space/matrix";
import { spotIn } from "../../space/matrix";
import { Vector3 } from "../../space/vector3";
import type { Fit } from "../road/thing";

/** A place in a model where a thing may stand: the middle of the floor there, in the world, and how large a thing it takes. */
export interface Stand extends Fit {
  readonly at: Vector3;
}

/** A place of the note a model has on them (`pipeline/camp/stands.py`): the middle of its floor on the model's axes, then how wide, tall and deep a thing may be. */
type Line = readonly [x: number, y: number, z: number, wide: number, tall: number, deep: number];

/** The places for things in a model as it stands, in the order they are filled; none in one that says of none. */
export function standsIn(parts: readonly { readonly notes: unknown; readonly at: Matrix }[]): readonly Stand[] {
  return parts.flatMap(({ notes, at }) => ((notes as { stands?: readonly Line[] } | undefined)?.stands ?? []).map(([x, y, z, wide, tall, deep]) => ({ at: spotIn(new Vector3(x, y, z), at), wide, tall, deep })));
}
