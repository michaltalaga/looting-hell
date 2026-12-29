import type { Standing } from "../../road/ground";
import { besideOf } from "../../road/ground";
import type { Pose } from "../../road/poses";
import type { Stance } from "../performer";
import { PEEL } from "./peel";
import type { OnItsWay, Setting } from "./settingIn";
import { isLifted, WAYS_IN } from "./settingIn";

/** A place a relic is to have in a building, such as a window: the middle of its floor and the way it looks, how high that floor is over the ground before it and in the world, and how large a thing goes in there, in metres. */
export interface RelicWindow extends Standing {
  readonly over: number;
  readonly height: number;
  readonly fits: { readonly wide: number; readonly tall: number; readonly deep: number };
  /** Where the long shovel stands with which relics are lifted into the windows there that no hand reaches; null where there is none. */
  readonly peel: Standing | null;
}

/** Where a relic is to stand; "not yet" while the building it is kept in is being put up, and null where there is no place for it. */
export type WindowFor = RelicWindow | "not yet" | null;

/** Where what somebody brings is to stand, and how far it is on its way there from their hands. */
export interface SetIn extends Omit<RelicWindow, "peel">, OnItsWay {}

/** A move made for one window will do for one whose floor is no more than this off that one's, and for whoever stands this much further from it, in metres. */
const REACHES = { off: 0.25, further: 0.04 } as const;

/** How somebody gets a relic into its window, and where they stand for that. */
export interface WayIn {
  readonly stands: Standing;
  readonly setting: Setting;
}

/** The first of these places where somebody who holds themselves so is in nothing and nobody's way, but for their hands, which are to touch something; null where there is none, and "not yet" while it isn't known how much room that takes. */
type FirstClear = (places: readonly Standing[], pose: Pose) => Standing | "not yet" | null;

/** How a relic gets into this window: the way made for the one most like it, by hand or on the shovel; null where nobody could get it in. */
export function settingFor({ over, peel }: Pick<RelicWindow, "over" | "peel">): Setting | null {
  const off = ({ floor }: Setting) => Math.abs(floor - over);
  return WAYS_IN.filter((way) => off(way) <= REACHES.off && (peel !== null || !isLifted(way))).toSorted((one, other) => off(one) - off(other))[0] ?? null;
}

/** How somebody gets a relic into its window, from straight before it; null where they can't, or there is no room to stand there, and "not yet" while that isn't known. */
export function wayInto(window: RelicWindow, firstClear: FirstClear): WayIn | "not yet" | null {
  const setting = settingFor(window);
  if (!setting) return null;
  const { from, aside, goes } = setting;
  const stands = firstClear([from, from + REACHES.further].map((out) => besideOf(window, { x: -aside, out, turn: 180 })), goes.stands);
  return stands && (stands === "not yet" ? stands : { stands, setting });
}

/** Whether a relic stands in its window after so many seconds of that. */
export const isInAfter = ({ isIn }: Setting, seconds: number): boolean => seconds >= isIn;

/** How whoever does that is so many seconds into it: it is in their hands, or on the shovel, until it is in. */
export function settingInAt(setting: Setting, window: RelicWindow, seconds: number): Omit<Stance, keyof Standing> {
  const { clip, takes, goes, board } = setting;
  const pose = { ...goes.stands, clip, at: Math.min(1, seconds / takes) };
  const reaches = board && { reaches: underIt(window, board(seconds)) };
  return isInAfter(setting, seconds) ? { pose: { ...pose, loaded: false }, ...reaches } : { pose, ...reaches, setIn: { ...window, ...setting.onItsWay(seconds) } };
}

/** Where the pin of the shovel's board is, for the middle of the board to be there. */
function underIt(window: RelicWindow, { clears, juts, share }: ReturnType<NonNullable<Setting["board"]>>): NonNullable<Stance["reaches"]> {
  return { ...besideOf(window, { x: 0, out: juts + PEEL.ahead, turn: 180 }), height: window.height + clears, share };
}
