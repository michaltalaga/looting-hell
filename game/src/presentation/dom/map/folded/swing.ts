import { eased, share } from "./moments";

/** Seconds: a panel springs up a little as nothing holds it any more, hangs there, falls, and comes to rest after it has bounced twice. */
const SWING = { sprung: 0.34, falls: 0.5, lands: 1.28, first: 1.52, rests: 1.66 } as const;
/** How far it springs up, and how far each bounce takes it back, in radians. */
const [SPRUNG, BOUNCES] = [0.42, [0.2, 0.06]] as const;
/** How it trembles as it springs up, and how its fall gets faster. */
const [TREMBLES, FASTER] = [5, 1.9] as const;
/** Its free edge comes so many seconds after its fold. */
const LAGS = 0.13;
/** So much of a bounce its fold has: the nearer to that, the less a panel is thrown up again. */
const AT_THE_FOLD = 0.35;

/** By then all of it lies still. */
export const LIES_STILL = SWING.rests + LAGS;
/** When its free edge slaps on the table, for whoever listens. */
export const SLAPS = SWING.lands + LAGS;

/** How far the panel is turned so many seconds after it was let go, at a share of the way from its fold to its free edge: from 0, folded up, to half a turn. */
export function turnedAt(seconds: number, along: number): number {
  const now = seconds - LAGS * along * along;
  if (now <= 0) return 0;
  if (now < SWING.falls) {
    const up = share(now, 0, SWING.sprung);
    return SPRUNG * (1 - (1 - up) ** 2 * Math.cos(up * TREMBLES));
  }
  if (now < SWING.lands) return SPRUNG + (Math.PI - SPRUNG) * share(now, SWING.falls, SWING.lands) ** FASTER;
  const [from, to, back] = now < SWING.first ? [SWING.lands, SWING.first, BOUNCES[0]] : [SWING.first, SWING.rests, BOUNCES[1]];
  return Math.PI - back * Math.sin(Math.PI * share(now, from, to)) * (AT_THE_FOLD + (1 - AT_THE_FOLD) * along);
}

/** How much of the way up to where it comes to rest the sheet has gone by then, as it gets longer. */
export const risenAt = (seconds: number): number => eased(share(seconds, SWING.sprung, SWING.first));
