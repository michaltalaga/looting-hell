import type { Box } from "../space/spot";
import type { LaidAt } from "../ui/layer";
import type { Size } from "../ui/wholeIn";
import { wholeIn } from "../ui/wholeIn";

/** What is laid over a picture somewhere, and how much room it takes there. */
export interface Taking {
  readonly at: LaidAt;
  readonly takes: Size;
}

/** Whoever stands close together and speaks at once: what was said last stands right over its speaker, and what was said before that goes up out of its way, so that they are read from the top down. Given in the order they were said. */
export function oneOverAnother(said: readonly Taking[]): readonly LaidAt[] {
  const clear: Box[] = [];
  return said.toReversed().map(({ at, takes }) => {
    const box = boxOf(at, takes);
    const raised = raisedClearOf(clear, box);
    clear.push(raised);
    return { ...at, lift: box.bottom - raised.bottom };
  }).toReversed();
}

function boxOf({ spot, within }: LaidAt, takes: Size): Box {
  const { x, y } = within ? wholeIn(within, spot, takes) : spot;
  return { left: x - takes.width / 2, right: x + takes.width / 2, top: y - takes.height, bottom: y };
}

/** Goes up over one that is in its way after another, until none is. */
function raisedClearOf(others: readonly Box[], box: Box): Box {
  const under = others.find((other) => box.left < other.right && other.left < box.right && box.top < other.bottom && other.top < box.bottom);
  return under ? raisedClearOf(others, { ...box, top: under.top - (box.bottom - box.top), bottom: under.top }) : box;
}
