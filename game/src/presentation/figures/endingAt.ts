import { turnOf } from "../battle/turning";
import type { Footing, Placed } from "./footwork";

/** The same steps, ending right where somebody is bound instead of a few centimetres off it: what they miss it by is spread over all of the way, by how far they have come, so that no foot is seen to slide. */
export function endingAt(goal: Pick<Placed, "x" | "z"> & { readonly heading?: number | undefined }, footings: readonly Footing[]): readonly Footing[] {
  const [first, last] = [footings[0], footings.at(-1)];
  if (!first || !last) return footings;
  let [far, before]: [number, Placed] = [0, first];
  const gone = footings.map((footing) => {
    far += Math.hypot(footing.x - before.x, footing.z - before.z);
    before = footing;
    return far;
  });
  if (far === 0) return footings;
  const [x, z, turn] = [goal.x - last.x, goal.z - last.z, turnOf((goal.heading ?? last.heading) - last.heading)];
  return footings.map((footing, index) => {
    const share = (gone[index] as number) / far;
    return { ...footing, x: footing.x + x * share, z: footing.z + z * share, heading: footing.heading + turn * share };
  });
}
