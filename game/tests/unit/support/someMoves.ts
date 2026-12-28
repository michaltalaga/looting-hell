import type { MovesAsked, RecordedMove } from "../../../src/presentation/figures/moves/recordedMove";

/** Clips asked for of a made-up body, each at 20 rows a second. */
export const asked = (model: string, clips: readonly string[], more: Partial<MovesAsked> = {}): MovesAsked => ({ model, lent: null, clips: new Map(clips.map((clip) => [clip, 20])), leftOut: new Set(), still: false, ...more });

const BYTES_PER_NUMBER = 4;

/** A move that takes so many bytes. */
export const move = (bytes = BYTES_PER_NUMBER, isLent = false): RecordedMove => ({ rows: 2, rate: 20, isLent, bones: [new Float32Array(bytes / BYTES_PER_NUMBER)], sockets: new Map(), joints: [] });
