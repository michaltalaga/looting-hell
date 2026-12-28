import type { GroundPoint, Standing } from "../camp/road/ground";
import type { Fought, Haul } from "./afterBattleView";
import { HEAP_REACH } from "./heaped";
import type { LineUp } from "./lineUp";
import type { BandSeen } from "./wholeBand";

/** The room somebody takes to the viewer and the pointer: how tall they are, in metres, and how wide, as a share of that. */
export const TAKES = { lying: { tall: 0.75, wide: 2.6 }, standing: { tall: 1.85, wide: 0.62 } } as const;
/** The chest and the pile as the viewer sees them: how far before its middle its front is, how high and how wide it stands there, in metres. */
const CHEST = { before: 0.45, tall: 0.75, wide: 1.6 } as const;
const PILE = { before: HEAP_REACH, tall: 0.4, wide: 2 * HEAP_REACH } as const;
const CLIENT_WIDE = 0.9;
/** How much is seen of where the loot goes: so much beside the pile for whoever throws something onto it, so much more in all than it takes, and at least so much, in metres across. */
const LOOT = { throwers: 0.6, round: 0.7, least: 4.4 } as const;

/** What there is before those who fought: a chest for gold, finds to throw on a pile, some that lie there from the beginning, and whoever had the mission done. */
export interface BeforeBand {
  readonly chest: boolean;
  readonly pile: boolean;
  readonly heap: boolean;
  readonly client: boolean;
}

export function beforeBand({ pay, finds, client }: Haul, lying: readonly number[]): BeforeBand {
  return { chest: pay.length + finds.length > 0, pile: finds.length > 0, heap: lying.length > 0, client: client !== null };
}

/** Everybody in their places and what is before them, for a picture of all of it. `reach`: how far to each side of the road's middle they reach by their models, in metres. */
export function everybodyPictured({ spots, chest, pile, client, halfWide }: LineUp, fought: readonly Fought[], before: BeforeBand, reach: number): BandSeen {
  const upright = (at: GroundPoint, { tall, wide }: { readonly tall: number; readonly wide: number }) => ({ at, tall, wide: tall * wide });
  const those = (areDown: boolean) => fought.filter(({ fell }) => fell === areDown).map(({ id }) => upright(spots.get(id) as Standing, areDown ? TAKES.lying : TAKES.standing));
  const waiting = before.client ? [upright(client, TAKES.standing)] : [];
  const thing = ({ x, z }: GroundPoint, { before: front, tall, wide }: typeof CHEST | typeof PILE) => ({ at: { x, z: z - front }, tall, wide });
  return {
    lying: those(true),
    standing: those(false),
    waiting,
    things: [...(before.chest ? [thing(chest, CHEST)] : []), ...(before.heap ? [thing(pile, PILE)] : [])],
    halfWide: Math.max(halfWide, reach, ...waiting.map(({ at, wide }) => Math.abs(at.x) + wide / 2)),
  };
}

/** All of where the loot goes: the chest, the pile if there is one, and whoever pays. Its middle, and how much is seen of it across, in metres. */
export function lootPictured({ chest, pile, client }: LineUp, before: BeforeBand): { readonly middle: GroundPoint; readonly across: number } {
  const left = before.pile ? pile.x - HEAP_REACH - LOOT.throwers : chest.x - CHEST.wide / 2;
  const right = before.client ? client.x + CLIENT_WIDE / 2 : chest.x + CHEST.wide / 2;
  return { middle: { x: (left + right) / 2, z: chest.z }, across: Math.max(LOOT.least, right - left + LOOT.round) };
}
