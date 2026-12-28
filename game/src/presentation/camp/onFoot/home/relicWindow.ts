import type { Standing } from "../../road/ground";
import { besideOf } from "../../road/ground";
import type { Pose } from "../../road/poses";
import type { Stance } from "../performer";
import { LADEN } from "../rooms";
import { apart } from "../wayRound";
import type { ByHand, OnItsWay, Setting } from "./settingIn";
import { BY_HAND, OFFERED_UP } from "./settingIn";

/** A place a relic is to have in a building, such as a window: the middle of its floor and the way it looks, how high that floor is over the ground before it and in the world, and how large a thing goes in there, in metres. */
export interface RelicWindow extends Standing {
  readonly over: number;
  readonly height: number;
  readonly fits: { readonly wide: number; readonly tall: number; readonly deep: number };
}

/** Where a relic is to stand; "not yet" while the building it is kept in is being put up, and null where there is no place for it. */
export type WindowFor = RelicWindow | "not yet" | null;

/** Where what somebody brings in both arms is to stand, and how far it is on its way there from their hands. */
export interface SetIn extends RelicWindow, OnItsWay {}

/** The moves of all ways to set a relic in. */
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

/** A move made for one window will do for one whose floor is no more than this off that one's, and for whoever stands no more than this further from it, in metres. */
const REACHES = { off: 0.25, further: 0.05 } as const;
/** Whoever brings a relic stands straight before its window: no nearer than this to its middle to hold it up, and a little further out at a time until there is room, in metres. */
const BEFORE = { nearest: 0.96, step: 0.04, steps: 60 } as const;

/** Where one may stand to set something into a window, the nearest place first. */
const placesBefore = (window: RelicWindow, nearest: number): readonly Standing[] => Array.from({ length: BEFORE.steps }, (_, step) => besideOf(window, { x: 0, out: nearest + step * BEFORE.step, turn: 180 }));

/** How somebody gets a relic into its window, and where they stand for that. */
export interface WayIn {
  readonly stands: Standing;
  readonly setting: Setting;
}

/** The first of these places where somebody who does this is in nothing and nobody's way; null where there is none, and "not yet" while it isn't known how much room that takes. */
type FirstClear = (places: readonly Standing[], doing: Doing) => Standing | "not yet" | null;

/** How somebody gets a relic into its window: by hand if they can reach it, or else held up, from where all they do with it is clear of what stands under that window. Null where there is no room for either, and "not yet" while that isn't known. */
export function wayInto(window: RelicWindow, firstClear: FirstClear): WayIn | "not yet" | null {
  const byHand = settingByHand(window);
  const near = byHand && firstClear(placesBefore(window, byHand.from), REACHING);
  if (near === "not yet") return near;
  if (near && apart(near, window) <= byHand.from + REACHES.further) return { stands: near, setting: byHand };
  const below = firstClear(placesBefore(window, BEFORE.nearest), OFFERING);
  return below && (below === "not yet" ? below : { stands: below, setting: OFFERED_UP });
}

/** The way by hand made for the window most like this one; null where no hand reaches it. */
function settingByHand(window: RelicWindow): ByHand | null {
  const off = ({ floor }: ByHand) => Math.abs(floor - window.over);
  return BY_HAND.toSorted((one, other) => off(one) - off(other)).find((way) => off(way) <= REACHES.off) ?? null;
}

/** Whether a relic stands in its window after so many seconds of that. */
export const isInAfter = ({ isIn }: Setting, seconds: number): boolean => seconds >= isIn;

/** How whoever does that is so many seconds into it: their arms are round the relic until it is in. */
export function settingInAt(setting: Setting, window: RelicWindow, seconds: number): Omit<Stance, keyof Standing> {
  const pose = { ...LADEN.stands, clip: setting.clip, at: Math.min(1, seconds / setting.takes) };
  return isInAfter(setting, seconds) ? { pose: { ...pose, loaded: false } } : { pose, setIn: { ...window, ...setting.onItsWay(seconds) } };
}
