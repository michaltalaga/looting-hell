import { meanRound } from "./ink";

/** What no stroke has covered gets its colours from those round it, so far off at the most, in points: they run into the gaps. */
const RUNS = 30;

/** When there is colour on each point of a picture that a brush reaches at these times, in seconds; infinite is where it never comes. */
export function whenPainted(reached: Float32Array, width: number, height: number): Float32Array {
  const known = reached.map((at) => (Number.isFinite(at) ? 1 : 0));
  const round = meanRound(known, width, height, RUNS);
  const sum = meanRound(reached.map((at) => (Number.isFinite(at) ? at : 0)), width, height, RUNS);
  let last = 0;
  for (const at of reached) if (Number.isFinite(at)) last = Math.max(last, at);
  return reached.map((at, index) => {
    if (Number.isFinite(at)) return at;
    const share = round[index] as number;
    return share > 0.001 ? (sum[index] as number) / share : last;
  });
}
