import type { AssetContainer, Scene } from "@babylonjs/core";
import type { Body, ClipRows } from "../../../figures/body";
import type { Recording } from "../../../figures/bodyRows";
import { BodyRows } from "../../../figures/bodyRows";
import type { RecordedMove, RecordedMoves } from "../../../figures/moves/recordedMove";
import { AS_MODELLED } from "../../../figures/moves/recordedMove";
import { BakedPart } from "../bakedPart";
import { rewriteRow, rowsPlayer } from "../bakedRows";
import type { InstanceBatches } from "../instanceBatches";
import { mouldOf } from "./bodyMould";

/** A body's model with every clip in a texture per way its parts sit in it: the graphics card plays it back. */
export interface BakedBody extends Body {
  readonly parts: readonly BakedPart[];
}

/** What a body is made of besides its model: its moves, how many rows to leave free after them, for poses worked out while the game runs, and what draws its parts. */
export interface BodyMadeOf {
  readonly moves: RecordedMoves;
  readonly spare: number;
  readonly batches: InstanceBatches;
}

/** One more body of a model, which shows the moves recorded of it. */
export function recordedBody(url: string, container: AssetContainer, scene: Scene, { moves, spare, batches }: BodyMadeOf): BakedBody {
  const mould = mouldOf(url, container);
  const all = [...moves.values()];
  const spareFrom = all.reduce((sum, { rows }) => sum + rows, 0);
  const count = spareFrom + spare;
  const joined = (part: (move: RecordedMove) => Float32Array) => inOne(all.map(part), count / spareFrom);
  const recorded = mould.inverses.map((meshInverse, source) => {
    const data = joined(({ bones }) => bones[source] as Float32Array);
    return { data, meshInverse, player: rowsPlayer(data, count, scene) };
  });
  const every = mould.cast().map(({ mesh, source, ...part }) => {
    mesh.bakedVertexAnimationManager = recorded[source]?.player ?? null;
    return { ...part, drawn: new BakedPart(mesh, batches, source) };
  });
  const far = new Map(every.filter(({ isFar }) => isFar).map(({ of, drawn }) => [of, drawn]));
  const parts = every.filter(({ isFar }) => !isFar).map(({ of, drawn }) => {
    drawn.far = far.get(of) ?? null;
    return drawn;
  });
  const recordings = recorded.map(({ data, meshInverse, player }): Recording => ({ data, meshInverse, written: (row) => rewriteRow(player.texture, data, row, data.length / count) }));
  const sockets = new Map([...(all[0]?.sockets.keys() ?? [])].map((name) => [name, joined(({ sockets: of }) => of.get(name) as Float32Array)]));
  const joints = mould.jointNames.map((_, joint) => joined(({ joints: of }) => of[joint] as Float32Array));
  const { bones, jointNames, height, notes } = mould;
  return {
    url,
    parts,
    clips: rowsOf(moves),
    sockets,
    joints,
    jointNames,
    height,
    rows: new BodyRows({ recordings, sockets, joints, bones: bones.map(({ name }) => name), parents: bones.map(({ parent }) => parent), spareFrom, count }),
    notes,
  };
}

/** Which rows each clip has once they are one after another. */
function rowsOf(moves: RecordedMoves): ReadonlyMap<string, ClipRows> {
  const clips = new Map<string, ClipRows>();
  let start = 0;
  for (const [clip, { rows, rate }] of moves) {
    if (clip !== AS_MODELLED) clips.set(clip, { start, end: start + rows - 1, rate });
    start += rows;
  }
  return clips;
}

/** Rows one after another, with room for so many times as many. What is only shown isn't copied, as other pictures may show the same rows. */
function inOne(rows: readonly Float32Array[], room: number): Float32Array {
  const [first] = rows;
  if (first && rows.length === 1 && room === 1) return first;
  const all = new Float32Array(Math.round(rows.reduce((sum, { length }) => sum + length, 0) * room));
  let at = 0;
  for (const each of rows) {
    all.set(each, at);
    at += each.length;
  }
  return all;
}
