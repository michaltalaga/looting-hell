import type { BlowShown } from "../../../application/view/battle/battlePicture";
import { shareOf } from "../../../domain/shares";
import type { ClipRows } from "../../figures/body";
import type { Reach } from "../../figures/weaponReach";

/** How long the weapon rests in its target once the blow has landed, in seconds: a slow frame can't skip the one moment that must be seen. */
const CONTACT = 0.06;

/**
 * The row of a strike's clip to show at this moment. The clip is played slower or faster than it was made, so that
 * what strikes arrives when the battle says the blow lands, or a shot leaves, and the clip ends when the strike does.
 */
export function strikeRow(blow: BlowShown, time: number, rows: ClipRows, { arrives, leaves }: Reach): number {
  const last = rows.end - rows.start;
  const { letsGoAt: letsGo } = blow;
  const done = blow.missile ? leaves : arrives;
  const frame = time < letsGo ? done * shareOf(time, blow.swungAt, letsGo) : done + (last - done) * shareOf(time, letsGo + CONTACT, blow.endsAt);
  return rows.start + Math.floor(frame);
}
