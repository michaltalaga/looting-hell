import { eased, shareOf } from "../../../domain/shares";
import type { Room } from "../../battle/room/room";
import type { Standing } from "../road/ground";
import { besideOf } from "../road/ground";
import { POSES } from "../road/poses";
import type { Act, Stance } from "./performer";
import type { FreePlace } from "./placesRound";
import { firstFree } from "./placesRound";
import { standing } from "./walking";

/** How much room what somebody holds takes, none for whoever holds nothing. */
export interface Laid {
  /** Once it lies on the ground before them, as they stand to take it up. */
  (id: string): Room;
  /** On its way from their hands to the ground, there as they are now. */
  onItsWay(id: string, stance: Stance): Room;
}

/** For people whose hands are always empty. */
export const NOTHING_LAID: Laid = Object.assign(() => [], { onItsWay: () => [] });

/** The move in which somebody takes up what lies before them: how long it lasts, how long until their hands are on it and until they hold it as ever, and how long it takes to be laid over how they stand, in seconds. */
const TAKES_UP = { clip: "take-up", lasts: 1.4, reached: 0.62, held: 0.95, overlaid: 0.18 } as const;
/** The moment of a move in which somebody's hands are on what lies on the ground before them, from 0 to 1. */
export const ON_THE_GROUND = { clip: TAKES_UP.clip, at: TAKES_UP.reached / TAKES_UP.lasts } as const;
/** What somebody lays down lies as near to them as it can, or this much further off at a time, in metres. */
const FURTHER = { step: 0.05, steps: 14 } as const;

/** Somebody whose hands are empty, as what they hold lies where they would take it up from here. */
export const emptyHanded = (stance: Stance, laid: Standing): Stance => ({ ...stance, putDown: { ...laid, share: 1 } });

/** Takes up what lies on the ground before them, as if they stood there exactly. */
export const takesUp = (at: Standing, laid: Standing = at): Act => ({
  lasts: TAKES_UP.lasts,
  at(seconds): Stance {
    const { clip, lasts, reached, held, overlaid } = TAKES_UP;
    const over = [{ clip, at: seconds / lasts, share: eased(Math.min(seconds, lasts - seconds) / overlaid) }];
    return { ...standing(at, { ...POSES.stand, over }), putDown: { ...laid, share: 1 - eased(shareOf(seconds, reached, held)) } };
  },
});

/** Where somebody stands to take up what they lay down from here, turned one of these ways, in degrees, the likeliest first: it is in nothing that takes these rooms if that can be. */
export function laidBeside(at: Standing, ways: readonly number[], things: Room, taken: readonly Room[]): FreePlace {
  const places = ways.flatMap((turn) => Array.from({ length: FURTHER.steps }, (_, step) => besideOf({ ...at, turn }, { x: 0, out: step * FURTHER.step, turn: 0 })));
  return firstFree(places, things, taken) ?? { place: at, free: -Infinity };
}
