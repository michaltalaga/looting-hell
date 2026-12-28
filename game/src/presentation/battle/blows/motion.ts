/** A share from 0 to 1 that goes fast at first and slows down to its end. */
export const slowingDown = (share: number): number => 1 - (1 - share) ** 3;

/** A share from 0 to 1 that shoots a little past its end and comes back to it. */
export const springing = (share: number): number => 1 + 2.7 * (share - 1) ** 3 + 1.7 * (share - 1) ** 2;
