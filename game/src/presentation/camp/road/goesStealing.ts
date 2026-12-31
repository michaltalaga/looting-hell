import { apart, distanceTo } from "../../battle/room/lines";
import type { Found } from "../components/bearers";
import type { Placement } from "./arrangeBand";
import type { Stop } from "./gathering";
import { besideOf } from "./ground";
import type { Standing } from "./ground";
import type { Hoard } from "./hoard";

/** Whoever is this near to a thief is by, in metres: no nearer do two stand at one grave. */
const BY = 2.5;
/** So far a thief backs off from what they rob before they turn, and so near to them and to that way nobody works meanwhile, in metres: a smith's hammer comes down that far off. */
const BACKS_OFF = { far: 1.8, clear: 1.4 } as const;

/** What a thief is about: what they do with a thing at home, the places they put things down in there, what they are after and what lies there already. */
export interface Theft extends Pick<Hoard, "next" | "nextPlace" | "lying"> {
  readonly atHome: Stop["doing"];
  readonly places: readonly Standing[];
  /** Where they get at what they are after; null for nowhere. */
  readonly source: Stop | null;
}

/** Where a thief gets at something that can be stolen, and what they do there. */
export const stopToRob = ({ at, says: { doing } }: Found<"robbed">): Stop => ({ ...at, doing });

/** Has somebody go for the next thing, bring it home and be at it there, and do what they do anyway until they go for another. */
export function goesStealing({ id, round, whenAsked, ...first }: Placement, { atHome, places, next, nextPlace, lying, source }: Theft): Placement {
  const isAtIt = (place: number | undefined): readonly Stop[] => {
    const at = place === undefined ? undefined : places[place];
    return at ? [{ ...at, doing: atHome }] : [];
  };
  const brings = next && source ? [source, ...isAtIt(nextPlace).map((stop) => ({ ...stop, brings: next.kind }))] : [];
  const [before, ...after] = [...brings, ...isAtIt(lying.at(-1)?.place), first, ...(round ?? [])] as [Stop, ...Stop[]];
  return { id, ...before, round: after, ...(whenAsked && { whenAsked }) };
}

/** Has somebody do only what they do elsewhere, as long as there is any of that, while a thief is at a place: out of their way as they back off from there, and out of sight where they are to be alone. */
export function staysAway(resident: Placement, from: Standing, isToBeAlone: boolean): Placement {
  const { id, round = [], whenAsked, ...first } = resident;
  const backsOff = { from, to: besideOf(from, { x: 0, out: -BACKS_OFF.far, turn: 0 }) };
  const [before, ...after] = [first, ...round].filter((stop) => (isToBeAlone ? apart(stop, from) > BY : distanceTo(backsOff, stop) > BACKS_OFF.clear));
  return before ? { id, ...before, ...(resident.round && { round: after }), ...(whenAsked && { whenAsked }) } : resident;
}
