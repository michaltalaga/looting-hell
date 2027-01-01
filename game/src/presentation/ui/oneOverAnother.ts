import type { Box } from "../space/spot";
import type { LaidAt } from "./layer";
import type { Size } from "./wholeIn";
import { wholeIn } from "./wholeIn";

/** What is laid over a picture somewhere, and how much room it takes there. */
export interface Taking {
  readonly at: LaidAt;
  readonly takes: Size;
}

/** Things to be read that would hide one another: the last of them stays right over where it belongs, and those before it go up out of its way, so that they are read from the top down. */
export function oneOverAnother(all: readonly Taking[]): readonly LaidAt[] {
  const clear: Box[] = [];
  return all.toReversed().map(({ at, takes }) => {
    const box = boxOf(at, takes);
    const raised = raisedClearOf(clear, box);
    clear.push(raised);
    return { ...at, lift: (at.lift ?? 0) + box.bottom - raised.bottom };
  }).toReversed();
}

function boxOf({ spot, within, lift = 0 }: LaidAt, takes: Size): Box {
  const { x, y } = within ? wholeIn(within, spot, takes) : spot;
  const bottom = y - lift;
  return { left: x - takes.width / 2, right: x + takes.width / 2, top: bottom - takes.height, bottom };
}

/** Goes up over one that is in its way after another, until none is. */
function raisedClearOf(others: readonly Box[], box: Box): Box {
  const under = others.find((other) => box.left < other.right && other.left < box.right && box.top < other.bottom && other.top < box.bottom);
  return under ? raisedClearOf(others, { ...box, top: under.top - (box.bottom - box.top), bottom: under.top }) : box;
}
