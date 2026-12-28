import { eased } from "../../domain/shares";
import type { GroundPoint, Standing } from "../camp/road/ground";
import type { Framing } from "../gate/babylon/fieldCamera";
import { FIRST_ROW } from "../gate/gateGround";

/** Those who set out are bound for the gate's mouth, this far behind its middle, in rows of so many, so far behind each other, in metres. */
const MOUTH = { deep: 1, perRow: 3, behind: 1.6 } as const;
const INTO_HELL = 180;
/** The viewer looks after them until their middle has come this much nearer to the gate, in metres: all of them are on their way by then, even of a large band. */
const SEEN_FOR = 9.5;
/** Meanwhile the viewer rises over the heads of those who stay and follows, first as slowly as this, in seconds: so far behind the middle of those who go, so high up, and with the gate over them. */
const FOLLOWS = { after: 2.8, away: 9, raised: 0.38, over: 0.25 } as const;

/** Somebody who sets out, and from where. */
export interface SetsOut {
  readonly id: string;
  readonly from: GroundPoint;
}

/** Where each of them is bound, whoever is nearest the gate first, as they go in first: nobody crosses the way of anybody beside them, and two of a row are a `passage` apart, in metres, so that others come through between them. */
export function placesInTheMouth(gate: GroundPoint, going: readonly SetsOut[], passage: number): ReadonlyMap<string, Standing> {
  const { deep, perRow, behind } = MOUTH;
  const nearest = going.toSorted((one, other) => other.from.z - one.from.z);
  const rows = Array.from({ length: Math.ceil(going.length / perRow) }, (_, row) => nearest.slice(row * perRow, (row + 1) * perRow).toSorted((one, other) => one.from.x - other.from.x));
  return new Map(rows.flatMap((inRow, row) => inRow.map(({ id }, place): [string, Standing] => [id, { x: gate.x + (place - (inRow.length - 1) / 2) * passage, z: gate.z + deep - row * behind, turn: INTO_HELL }])));
}

/** How far up the road the middle of all these is. */
export const middleOf = (all: readonly GroundPoint[]): number => all.reduce((sum, { z }) => sum + z, 0) / all.length;

/** Whether those who set out have been looked after for long enough: their middle was here, and has come there. */
export const isFarEnough = (from: number, now: number): boolean => now - from >= SEEN_FOR;

/** What the viewer looks at, and how, so many seconds after they set out, from how the band was looked at before. */
export function lookedAfter(before: Framing, middle: number, seconds: number): { readonly at: GroundPoint; readonly framing: Framing } {
  const share = eased(seconds / FOLLOWS.after);
  const toward = (from: number, to: number) => from + (to - from) * share;
  return {
    at: { x: 0, z: toward(FIRST_ROW, Math.max(FIRST_ROW, middle)) },
    framing: { away: toward(before.away, FOLLOWS.away), raised: toward(before.raised, FOLLOWS.raised), over: toward(before.over, FOLLOWS.over) },
  };
}
