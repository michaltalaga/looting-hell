import type { CampBearers } from "./bearers";

/** What somebody is in who won't have it opened. */
export interface ShutIn {
  /** The thing, by its name in the camp. */
  readonly thing: string;
  /** What the player is offered to do with it. */
  readonly offer: string;
}

/** What this one is in and won't have opened: the nearest thing that opens, if it is as near as they say. Null for whoever has nothing against it. */
export function shutIn(bearers: Pick<CampBearers, "with">, id: string): ShutIn | null {
  const insider = bearers.with("staysIn").find((each) => each.id === id);
  if (!insider) return null;
  const { at, says: { within } } = insider;
  const [nearest] = bearers
    .with("opens")
    .map((thing) => ({ thing: thing.id, offer: thing.says.offer, away: Math.hypot(thing.at.x - at.x, thing.at.z - at.z) }))
    .filter(({ away }) => away <= within)
    .toSorted((one, other) => one.away - other.away);
  return nearest ? { thing: nearest.thing, offer: nearest.offer } : null;
}
