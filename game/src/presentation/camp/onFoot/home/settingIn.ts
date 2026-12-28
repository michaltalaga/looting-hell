import { eased, shareOf } from "../../../../domain/shares";

type FromTo = readonly [from: number, to: number];

/** How far a relic is on its way from the arms of whoever brings it into its window, from 0 to 1: `risen` up to its height, turned as it is to stand and as large, and `share` over the ground. `clears`: how high over the floor there it still is, and `juts`: how far out of the window, in metres. */
export interface OnItsWay {
  readonly risen: number;
  readonly share: number;
  readonly clears: number;
  readonly juts: number;
}

/** How a relic gets into its window: the move of whoever brings it, how long that takes, after how much of it the relic stands in its place, in seconds, and where it is until then. */
export interface Setting {
  readonly clip: string;
  readonly takes: number;
  readonly isIn: number;
  onItsWay(seconds: number): OnItsWay;
}

/** By hand, over a floor so high, by somebody so far before the middle of the window, in metres. */
export interface ByHand extends Setting {
  readonly floor: number;
  readonly from: number;
}

/** Held over the window's edge, so high over it and jutting out by so much, in metres, set down there and pushed in, in seconds. The moves bring the hands to where it is at each of these moments (`pipeline/handling/loot.py`), so it never leaves them. */
const EDGE = { clears: 0.06, juts: 0.15, over: [1, 1.5], down: [1.5, 1.7], pushed: [2, 2.5] } as const satisfies { readonly clears: number; readonly juts: number } & Record<"over" | "down" | "pushed", FromTo>;
/** How far something is that takes from then to then, in seconds. */
const doneBy = (seconds: number, when: FromTo): number => eased(shareOf(seconds, ...when));

const byHand = (clip: string, floor: number, from: number): ByHand => ({
  clip,
  floor,
  from,
  takes: 3.7,
  isIn: EDGE.pushed[1],
  onItsWay: (seconds) => {
    const over = doneBy(seconds, EDGE.over);
    return { risen: over, share: over, clears: EDGE.clears * (1 - doneBy(seconds, EDGE.down)), juts: EDGE.juts * (1 - doneBy(seconds, EDGE.pushed)) };
  },
});

export const BY_HAND: readonly ByHand[] = [byHand("set-in-low", 0.71, 1.2), byHand("set-in-high", 1.07, 1.28)];

/** When it comes up by itself, goes in and is set down there, clear of what lies round the window's edge until then: by so much, in metres. */
const BY_ITSELF = { rises: [1.7, 2.9], goesIn: [2.8, 3.8], down: [3.8, 4], clears: 0.06 } as const satisfies Record<"rises" | "goesIn" | "down", FromTo> & { readonly clears: number };

/** Held up to a window that no hand reaches: the relic goes up and in by itself. */
export const OFFERED_UP: Setting = {
  clip: "offer-up",
  takes: 4.6,
  isIn: BY_ITSELF.down[1],
  onItsWay: (seconds) => ({ risen: doneBy(seconds, BY_ITSELF.rises), share: doneBy(seconds, BY_ITSELF.goesIn), clears: BY_ITSELF.clears * (1 - doneBy(seconds, BY_ITSELF.down)), juts: 0 }),
};
