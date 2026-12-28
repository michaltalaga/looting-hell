/** Waits for a moment when nobody would notice a bit of work, given how long the last bit took, in ms. */
export type Leisure = (tookMs: number) => Promise<void>;
