/** How much of the time from one moment to another is over, from 0 to 1. */
export const share = (now: number, from: number, to: number): number => Math.min(1, Math.max(0, (now - from) / (to - from)));

/** The same way, set off on and ended gently. */
export const eased = (part: number): number => part * part * (3 - 2 * part);
