import { eased, shareOf } from "../../../../domain/shares";
import type { Standing } from "../../road/ground";
import { besideOf } from "../../road/ground";
import type { Pose } from "../../road/poses";
import type { Stance } from "../performer";
import { LADEN } from "../rooms";
import { apart } from "../wayRound";

/** A place a relic is to have in a building, such as a window: the middle of its floor and the way it looks, how high that floor is over the ground before it and in the world, and how large a thing goes in there, in metres. */
export interface RelicWindow extends Standing {
  readonly over: number;
  readonly height: number;
  readonly fits: { readonly wide: number; readonly tall: number; readonly deep: number };
}

/** Where a relic is to stand; "not yet" while the building it is kept in is being put up, and null where there is no place for it. */
export type WindowFor = RelicWindow | "not yet" | null;

/** Where what somebody brings in both arms is to stand, and how far it is on its way there from their hands, from 0 to 1: `risen` up to that height, turned as it is to stand and as large, and `share` over the ground. `clears`: how high over the floor there it still is, in metres. */
export interface SetIn extends RelicWindow {
  readonly risen: number;
  readonly share: number;
  readonly clears: number;
}

/** How a relic gets into its window: the move of whoever brings it, how long that takes, and from when to when it comes up to the window's height and goes in, in seconds. Then it is set down there. */
export interface Setting {
  readonly clip: string;
  readonly takes: number;
  readonly rises: readonly [from: number, to: number];
  readonly goesIn: readonly [from: number, to: number];
}

/** By hand, over a floor so high in metres. The moves are made in `pipeline/handling/loot.py`. */
const BY_HAND: readonly (Setting & { readonly floor: number })[] = [
  { clip: "set-in-low", floor: 0.77, takes: 3.4, rises: [0.3, 1.1], goesIn: [1.1, 2.3] },
  { clip: "set-in-high", floor: 1.14, takes: 3.4, rises: [0.3, 1.1], goesIn: [1.1, 2.3] },
];
/** Held up to a window that no hand reaches: the relic goes up and in by itself. */
const OFFERED_UP: Setting = { clip: "offer-up", takes: 4.6, rises: [1.7, 2.9], goesIn: [2.8, 3.8] };
/** The moves of all of these. */
export const SETTINGS: readonly string[] = [...BY_HAND, OFFERED_UP].map(({ clip }) => clip);

/** What somebody does with a relic, whose room for that is measured, `but` for their hands where those are to touch something. */
interface Doing {
  readonly pose: Pose;
  readonly but?: "hands";
}

/** Setting it in by hand, and holding it up. How much room that takes says from where it is done, so the moves are needed before anybody goes there. */
const REACHING: Doing = { pose: LADEN.stands, but: "hands" };
const OFFERING: Doing = { pose: { ...LADEN.stands, clip: OFFERED_UP.clip } };
export const MEASURED_IN: readonly string[] = [REACHING, OFFERING].map(({ pose }) => pose.clip);

/** Hands reach in from no further than this before the middle of a window, and to a floor no more than this off the one a move is made for, in metres. */
const REACHES = { from: 1.3, off: 0.25 } as const;
/** It goes in so high over the floor, clear of what lies round the window's edge, in metres, and is set down within so many seconds. */
const SET_DOWN = { from: 0.06, within: 0.2 } as const;
/** Whoever brings a relic stands straight before its window, as near as this to its middle if there is room, or else a little further out at a time, in metres. */
const BEFORE = { nearest: 0.96, step: 0.04, steps: 60 } as const;

/** Where one may stand to set something into a window, the nearest place first. */
const placesBefore = (window: RelicWindow): readonly Standing[] => Array.from({ length: BEFORE.steps }, (_, step) => besideOf(window, { x: 0, out: BEFORE.nearest + step * BEFORE.step, turn: 180 }));

/** How somebody gets a relic into its window, and where they stand for that. */
export interface WayIn {
  readonly stands: Standing;
  readonly setting: Setting;
}

/** The first of these places where somebody who does this is in nothing and nobody's way; null where there is none, and "not yet" while it isn't known how much room that takes. */
type FirstClear = (places: readonly Standing[], doing: Doing) => Standing | "not yet" | null;

/** How somebody gets a relic into its window: by hand from right before it if they can reach it, or else held up, from where all they do with it is clear of what stands under that window. Null where there is no room for either, and "not yet" while that isn't known. */
export function wayInto(window: RelicWindow, firstClear: FirstClear): WayIn | "not yet" | null {
  const places = placesBefore(window);
  const nearest = firstClear(places, REACHING);
  if (nearest === "not yet") return nearest;
  const byHand = nearest && settingByHand(nearest, window);
  if (byHand) return { stands: nearest, setting: byHand };
  const below = firstClear(places, OFFERING);
  return below && (below === "not yet" ? below : { stands: below, setting: OFFERED_UP });
}

/** How whoever stands there sets a relic in by hand; null where they can't reach its window. */
function settingByHand(place: Standing, window: RelicWindow): Setting | null {
  if (apart(place, window) > REACHES.from) return null;
  const { over } = window;
  const off = ({ floor }: { readonly floor: number }) => Math.abs(floor - over);
  return BY_HAND.toSorted((one, other) => off(one) - off(other)).find((way) => off(way) <= REACHES.off) ?? null;
}

/** When a relic comes to stand on the floor of its window, from when to when, in seconds. */
const isSetDown = ({ goesIn }: Setting): readonly [from: number, to: number] => [goesIn[1], goesIn[1] + SET_DOWN.within];

/** Whether a relic stands in its window after so many seconds of that. */
export const isInAfter = (setting: Setting, seconds: number): boolean => seconds >= isSetDown(setting)[1];

/** How whoever does that is so many seconds into it: their arms are round the relic until it is in. */
export function settingInAt(setting: Setting, window: RelicWindow, seconds: number): Omit<Stance, keyof Standing> {
  const { clip, takes, rises, goesIn } = setting;
  const pose = { ...LADEN.stands, clip, at: Math.min(1, seconds / takes) };
  if (isInAfter(setting, seconds)) return { pose: { ...pose, loaded: false } };
  const [risen, share, down] = [rises, goesIn, isSetDown(setting)].map((when) => eased(shareOf(seconds, ...when))) as [number, number, number];
  return { pose, setIn: { ...window, risen, share, clears: SET_DOWN.from * (1 - down) } };
}
