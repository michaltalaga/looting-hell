import { eased, shareOf } from "../../../../domain/shares";
import { LADEN_ALOFT } from "../bearing";
import type { Gait } from "../rooms";
import { LADEN } from "../rooms";
import { PEEL } from "./peel";

type FromTo = readonly [from: number, to: number];

/** Where something is on its way into a window: how high over the floor there it still is, and how far out of the window, in metres. */
interface InWindow {
  readonly clears: number;
  readonly juts: number;
}

/** How far a relic is on its way from the arms of whoever brings it into its window, or from the shovel they bear, from 0 to 1: `risen` up to its height, turned as it is to stand and as large, and `share` over the ground. */
export interface OnItsWay extends InWindow {
  readonly risen: number;
  readonly share: number;
}

/** How a relic gets into a window: over a floor how high that is done, from how far before the middle of the window and how far to its left as one looks at it, in metres; how the relic is brought there; the move for it, how long that takes, after how much of it the relic stands in its place, in seconds, and where it is until then. */
export interface Setting {
  readonly floor: number;
  readonly from: number;
  readonly aside: number;
  readonly goes: Gait;
  readonly clip: string;
  readonly takes: number;
  readonly isIn: number;
  readonly onItsWay: (seconds: number) => OnItsWay;
  /** Where the top of the shovel's board is meanwhile, below the middle of what lies on it, and how nearly it is there, from 0 to 1; without it, it is done by hand. */
  readonly board?: (seconds: number) => InWindow & { readonly share: number };
}

/** Whether a relic goes in on the long shovel. */
export const isLifted = ({ board }: Setting): boolean => board !== undefined;

/** How far something is that takes from then to then, in seconds. */
const doneBy = (seconds: number, when: FromTo): number => eased(shareOf(seconds, ...when));

/** Held over the window's edge, so high over it and jutting out by so much, in metres, set down there and pushed in, in seconds. The moves bring the hands to where it is at each of these moments (`pipeline/handling/loot.py`), so it never leaves them. */
const EDGE = { clears: 0.06, juts: 0.15, over: [1, 1.5], down: [1.5, 1.7], pushed: [2, 2.5] } as const satisfies InWindow & Record<"over" | "down" | "pushed", FromTo>;

const byHand = (clip: string, floor: number, from: number): Setting => ({
  clip,
  floor,
  from,
  aside: 0,
  goes: LADEN,
  takes: 3.7,
  isIn: EDGE.pushed[1],
  onItsWay: (seconds) => {
    const over = doneBy(seconds, EDGE.over);
    return { risen: over, share: over, clears: EDGE.clears * (1 - doneBy(seconds, EDGE.down)), juts: EDGE.juts * (1 - doneBy(seconds, EDGE.pushed)) };
  },
});

/** The same on the long shovel (`pipeline/handling/peel.py`): held before the window, pushed in over its edge, set down, and the board drawn out from under it by so much, in metres, before the shovel is upright again. */
const LIFT = { clears: 0.09, juts: 0.5, drawn: 0.62, over: [0.3, 1.5], pushed: [1.75, 2.5], down: [2.5, 2.8], out: [3, 3.5], slips: [3.1, 3.3], back: [3.5, 4.3] } as const satisfies InWindow & { readonly drawn: number } & Record<"over" | "pushed" | "down" | "out" | "slips" | "back", FromTo>;

const lifted = (clip: string, floor: number, from: number): Setting => {
  const boardIsClear = (seconds: number) => LIFT.clears + (PEEL.thick - LIFT.clears) * doneBy(seconds, LIFT.down);
  return {
    clip,
    floor,
    from,
    aside: PEEL.aside,
    goes: LADEN_ALOFT,
    takes: 5,
    isIn: LIFT.slips[1],
    onItsWay: (seconds) => {
      const over = doneBy(seconds, LIFT.over);
      return { risen: over, share: over, clears: boardIsClear(seconds) * (1 - doneBy(seconds, LIFT.slips)), juts: LIFT.juts * (1 - doneBy(seconds, LIFT.pushed)) };
    },
    board: (seconds) => ({
      share: doneBy(seconds, LIFT.over) * (1 - doneBy(seconds, LIFT.back)),
      clears: boardIsClear(seconds),
      juts: LIFT.juts * (1 - doneBy(seconds, LIFT.pushed)) + LIFT.drawn * doneBy(seconds, LIFT.out),
    }),
  };
};

/** All the ways there are: by hand as high as hands reach, and on the shovel above that. */
export const WAYS_IN: readonly Setting[] = [byHand("set-in-low", 0.71, 1.2), byHand("set-in-high", 1.07, 1.28), lifted("lift-in-low", 2.22, 2.77), lifted("lift-in-middle", 2.83, 2.48), lifted("lift-in-high", 3.52, 1.9)];
