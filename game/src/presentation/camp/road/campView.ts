import { CEMETERY_BACK } from "./cemetery";
import type { GroundPoint } from "./ground";
import { STREAM } from "./roadPlan";

/** What the viewer looks at in the camp, and from where. */
export interface CampView extends GroundPoint {
  /** How high over the ground there what they look at is, in metres. */
  readonly up: number;
  /** How far from it they are, in metres. */
  readonly away: number;
  /** How far to the right of straight up the road they look, in radians. */
  readonly turn: number;
  /** How far down they look, in radians: the same from far and near, uphill and over whatever stands in the way, until the player changes it (`aboveOf` says from how high they look). */
  readonly tilt: number;
  /** How far beside it they look, when it isn't to be where in the picture it usually is. */
  readonly gaze?: Gaze;
}

/** How much further to the right and further down somebody looks than usual, in radians. */
export interface Gaze {
  readonly turn: number;
  readonly down: number;
}

/** A point of the camp, by how high over the ground it is. */
export interface SpotSeen extends GroundPoint {
  readonly up: number;
}

/** What is looked at is about so high over the ground, in metres, unless the viewer goes up to something higher: the middle of whoever stands there. */
const USUAL_UP = 1;
/** Where the viewer stands who comes in, from the middle of the band: so far off, and so high over what they look at, in metres. */
export const ENTRANCE = { off: 26, over: 8 } as const;
/** From as far off as they came in, the viewer looks past the band to the gate: so much higher than at what they look at, in radians. Near to it, they look straight at it. */
const LOOKS_PAST = 0.213;
/** The whole camp, as it is first seen. */
export const COMING_IN: CampView = { x: 0, z: 0, up: USUAL_UP, away: Math.hypot(ENTRANCE.off, ENTRANCE.over), turn: 0, tilt: Math.atan2(ENTRANCE.over, ENTRANCE.off) - LOOKS_PAST };

/** How near to what they look at the viewer may come, in metres; no further off than they came in. */
export const NEAREST = 4;
/** How far to either side of straight up the road the viewer may look, in radians: any further, and what stands there would be seen from behind, where there is nothing to see. */
const MOST_TURN = 1.1;
/** How far down the viewer may look, in radians: from level with whoever is there to nearly straight down. */
const TILT = { least: 0.06, most: 1.2 } as const;
/** What may be looked at: from here to here along the road, and so far to either side of it, up to so high over the ground, in metres. */
const LAND = { near: -10, far: 68, aside: 15, high: 14 } as const;
/** As far along the road as the cemetery goes, all of the way there is open to the left; none of it is from the stream on. */
const TO_THE_GRAVES = { whole: CEMETERY_BACK, gone: STREAM.z + STREAM.halfWidth } as const;

/** This share of the distance to what is looked at is left after one notch of a wheel. */
const NOTCH = 0.83;
/** What the viewer goes up to comes to the middle of the picture on the way: its way there is gone this many times as fast as the viewer's. */
const GATHERS = 2.2;
/** Who walks on from something high looks down again, by so much for each metre they go. */
const COMES_DOWN = 0.25;

/** Whoever is gone to be looked at is seen from so far, in metres. */
const LOOKED_AT_FROM = 13;
/** Whoever watches a building stands near the road, so that no other is before it: this far from its middle at most, in metres, where they are among the band, and this far once they are over the stream. */
const BY_THE_ROAD = { band: 10, hill: 3.5 } as const;
/** The graves are looked at from higher, so that no row hides the next, and from further off, in radians and metres: all of a yard, or one grave. They lie from here on to the left, and a yard's middle is here along the road. */
const GRAVES = { from: -16, middle: -2.4, tilt: 0.33, yard: 23.6, one: 19 } as const;

/** The nearest view to one that the viewer may have, with the cemetery going so many metres to the left. */
export function allowed(view: CampView, graves: number): CampView {
  const z = held(view.z, LAND.near, LAND.far);
  const left = LAND.aside + Math.max(0, graves - LAND.aside) * (1 - shareOf(z, TO_THE_GRAVES.whole, TO_THE_GRAVES.gone));
  return {
    ...view,
    x: held(view.x, -left, LAND.aside),
    z,
    up: held(view.up, USUAL_UP, LAND.high),
    away: held(view.away, NEAREST, COMING_IN.away),
    turn: held(view.turn, -MOST_TURN, MOST_TURN),
    tilt: held(view.tilt, TILT.least, TILT.most),
  };
}

/** The same view so many metres to the right of where the viewer looks, and further on. */
export function movedBy(view: CampView, right: number, on: number): CampView {
  const [sin, cos] = [Math.sin(view.turn), Math.cos(view.turn)];
  const down = Math.min(1, Math.hypot(right, on) * COMES_DOWN);
  return { ...view, x: view.x + cos * right + sin * on, z: view.z - sin * right + cos * on, up: view.up + (USUAL_UP - view.up) * down };
}

/** Looks from further to the left or right, at the same thing, and from higher or lower. */
export function turnedBy(view: CampView, turn: number, tilt: number): CampView {
  return { ...view, turn: view.turn + turn, tilt: view.tilt + tilt };
}

/** Goes so many notches of a wheel nearer, up to a spot if one is given; or that much back, which ends where the viewer came in. */
export function nearerBy(view: CampView, notches: number, to: SpotSeen | null): CampView {
  const away = held(view.away * NOTCH ** notches, NEAREST, COMING_IN.away);
  if (notches < 0) {
    const [gone, all] = [away - view.away, COMING_IN.away - view.away];
    return { ...between(view, COMING_IN, all > 0 ? gone / all : 1), away };
  }
  if (!to) return { ...view, away };
  const left = NOTCH ** (notches * GATHERS);
  const mix = (axis: "x" | "z" | "up") => to[axis] + (view[axis] - to[axis]) * left;
  return { ...view, x: mix("x"), z: mix("z"), up: mix("up"), away };
}

/** Looks at whoever or whatever is on the ground there from near, from the side the viewer looks from now; no further off than they are. */
export function lookingAt(view: CampView, { x, z }: GroundPoint): CampView {
  const { turn, tilt, away } = view;
  const isGrave = x < GRAVES.from;
  return { x, z, up: USUAL_UP, turn, tilt: isGrave ? Math.max(tilt, GRAVES.tilt) : tilt, away: Math.min(away, isGrave ? GRAVES.one : LOOKED_AT_FROM) };
}

/** Looks at something for longer from so many metres off, further than the viewer goes on their own if need be: from the road, as high as they came in. */
export function watching({ x, z, up }: SpotSeen, away: number): CampView {
  const { tilt } = COMING_IN;
  const level = away * Math.cos(aboveOf({ tilt, away }));
  const aside = BY_THE_ROAD.band + (BY_THE_ROAD.hill - BY_THE_ROAD.band) * shareOf(z - level, -STREAM.z, STREAM.z);
  return { x, z, up, away, tilt, turn: Math.asin(held((x - held(x, -aside, aside)) / level, -1, 1)) };
}

/** The cemetery, as far as it goes to the left: the graves dug last, in the middle of the picture. */
export function overGraves(graves: number): CampView {
  return { x: -graves, z: GRAVES.middle, up: USUAL_UP, away: GRAVES.yard, turn: 0, tilt: GRAVES.tilt };
}

/** A view on the way from one to another, 0 being the one and 1 the other. */
export function between(one: CampView, other: CampView, share: number): Required<CampView> {
  const mix = (from: number, to: number) => from + (to - from) * share;
  const [from, to] = [one.gaze ?? AHEAD, other.gaze ?? AHEAD];
  return {
    x: mix(one.x, other.x),
    z: mix(one.z, other.z),
    up: mix(one.up, other.up),
    away: mix(one.away, other.away),
    turn: mix(one.turn, other.turn),
    tilt: mix(one.tilt, other.tilt),
    gaze: { turn: mix(from.turn, to.turn), down: mix(from.down, to.down) },
  };
}

/** How steeply down from the viewer's eyes what they look at is, in radians, where nothing has them stand higher. */
export function aboveOf({ tilt, away }: Pick<CampView, "tilt" | "away">): number {
  return tilt + LOOKS_PAST * shareOf(away, NEAREST, COMING_IN.away);
}

/** How different two views are: 0 for the same one, a metre and a radian counting alike. */
export function apartFrom(one: CampView, other: CampView): number {
  const [from, to] = [one.gaze ?? AHEAD, other.gaze ?? AHEAD];
  return Math.hypot(one.x - other.x, one.z - other.z, one.up - other.up, one.away - other.away, one.turn - other.turn, one.tilt - other.tilt, from.turn - to.turn, from.down - to.down);
}

const AHEAD: Gaze = { turn: 0, down: 0 };

/** How far a value has come from one end to the other, from 0 to 1. */
export function shareOf(value: number, from: number, to: number): number {
  return held((value - from) / (to - from), 0, 1);
}

export function held(value: number, least: number, most: number): number {
  return Math.max(least, Math.min(most, value));
}
