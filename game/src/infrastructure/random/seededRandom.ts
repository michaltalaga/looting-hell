import type { RepeatableRandom } from "../../domain/ports/randomSource";

const UINT32 = 4_294_967_296;
const GOLDEN_GAMMA = 0x6d2b79f5;

/** A small, fast, repeatable generator (mulberry32). The same seed gives the same numbers. */
export class SeededRandom implements RepeatableRandom {
  position: number;

  constructor(seed: number) {
    this.position = seed >>> 0;
  }

  next(): number {
    this.position = (this.position + GOLDEN_GAMMA) >>> 0;
    let t = this.position;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / UINT32;
  }
}
