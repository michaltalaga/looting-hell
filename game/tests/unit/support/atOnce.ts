import type { Steps } from "../../../src/presentation/battle/babylon/bitByBit";

/** What work that may be left for later comes to, all of it done now. */
export function atOnce<Result>(steps: Steps<Result>): Result {
  for (;;) {
    const { done, value } = steps.next();
    if (done) return value;
  }
}
