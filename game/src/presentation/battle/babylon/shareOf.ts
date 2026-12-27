/** How far a number has come on the way from one to another, from 0 to 1. */
export const shareOf = (value: number, from: number, to: number) => Math.min(1, Math.max(0, (value - from) / (to - from)));
