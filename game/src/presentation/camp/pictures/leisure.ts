/** Waits for a moment when nobody would notice a bit of work, given how long the last bit took, in ms. */
export type Leisure = (tookMs: number) => Promise<void>;

/** The page is left alone for this long at least between two bits of work, in ms, and for so many times as long as the last one took: however slow the machine, what is done ahead takes no more than a third of its time. */
const REST = { atLeast: 50, share: 2 } as const;
/** How long after that a moment when the page has nothing to do is waited for, in ms. */
const PATIENCE = 1000;

/** Leisure in a browser. */
export const leisure: Leisure = (tookMs) =>
  new Promise((resolve) => {
    window.setTimeout(() => whenIdle(resolve), Math.max(REST.atLeast, tookMs * REST.share));
  });

function whenIdle(then: () => void): void {
  // Safari has no such thing.
  if (!("requestIdleCallback" in window)) then();
  else window.requestIdleCallback(() => then(), { timeout: PATIENCE });
}
