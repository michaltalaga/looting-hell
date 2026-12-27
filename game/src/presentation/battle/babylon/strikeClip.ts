import type { Blow } from "../../../domain/battle/blow";
import { letGoAt } from "../../../domain/battle/blow";
import type { ClipRows } from "./bakedBody";
import type { Reach } from "./weaponReach";

/** How long the weapon rests in its target once the blow has landed, in seconds: a slow frame can't skip the one moment that must be seen. */
const CONTACT = 0.06;

/**
 * The row of a strike's clip to show at this moment. The clip is played slower or faster than it was made, so that
 * what strikes arrives when the battle says the blow lands, or a shot leaves, and the clip ends when the strike does.
 */
export function strikeRow(blow: Blow, time: number, rows: ClipRows, { arrives, leaves }: Reach): number {
  const last = rows.end - rows.start;
  const letsGo = letGoAt(blow);
  const done = blow.shot ? leaves : arrives;
  const frame = time < letsGo ? done * shareOf(time, blow.swungAt, letsGo) : done + (last - done) * shareOf(time, letsGo + CONTACT, blow.endsAt);
  return rows.start + Math.floor(frame);
}

/** How far a moment is from one to another, from 0 to 1. */
function shareOf(time: number, from: number, to: number): number {
  return to > from ? Math.min(1, Math.max(0, (time - from) / (to - from))) : 1;
}
