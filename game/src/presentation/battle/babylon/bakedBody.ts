import type { AssetContainer, Scene } from "@babylonjs/core";
import type { Steps } from "../../figures/bitByBit";
import { BAKE_FPS } from "../../figures/body";
import { InstanceBatches } from "./instanceBatches";
import type { LentClips } from "./moves/moveRecorder";
import { MoveRecorder } from "./moves/moveRecorder";
import type { BakedBody } from "./moves/recordedBody";
import { recordedBody } from "./moves/recordedBody";

export type { BakedBody } from "./moves/recordedBody";

/** What a bake may be told besides which clips it takes. */
export interface BakeOptions {
  readonly lent?: LentClips | null;
  /** Rows a second for the clips that need more than `BAKE_FPS`. */
  readonly rates?: ReadonlyMap<string, number>;
  /** The meshes of the model that don't say how thick the body is, such as a peg in place of a leg it still has. */
  readonly leftOut?: ReadonlySet<string>;
  /** How many rows to leave free after the clips, for poses worked out while the game runs, such as one between two clips. */
  readonly spare?: number;
  /** Records only how each clip begins, for a body that never moves, such as one that has its picture taken: a small part of the work. */
  readonly still?: boolean;
  /** What draws its parts; alone where nobody sees them. */
  readonly batches?: InstanceBatches;
}

/** Records the clips asked for of a body's model and makes a body that shows them, all in this scene. It may be left for later after every row: the body isn't seen before it is done. */
export function* bakeBody(url: string, container: AssetContainer, scene: Scene, wanted: ReadonlySet<string>, { lent = null, rates = new Map(), leftOut = new Set(), spare = 0, still = false, batches = new InstanceBatches() }: BakeOptions = {}): Steps<BakedBody> {
  const recorder = new MoveRecorder(url, container, scene, leftOut);
  yield;
  const moves = yield* recorder.record({ clips: new Map([...wanted].map((clip) => [clip, rates.get(clip) ?? BAKE_FPS])), still, lent });
  recorder.dispose();
  return recordedBody(url, container, scene, { moves, spare, batches });
}
