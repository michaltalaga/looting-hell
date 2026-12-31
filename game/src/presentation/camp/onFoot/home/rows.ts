import type { GroundPoint, Standing } from "../../road/ground";
import { besideOf, turnToward } from "../../road/ground";
import { offRoad } from "../../road/roadPlan";

/** Nobody stands before something that is looked at, nor in the way of whoever is busy there: so far to either side of its middle is left free, in metres. */
const LANE = 1.1;
const ROWS = 4;
/** They stand round a thing no further to its side than this, in degrees from straight before it. */
const ROUND = 72;
/** How far from the road's middle they stand at least who aren't to be in the way of others there, with stretchers too, in metres. */
const OFF_THE_ROAD = 2;
const degrees = (radians: number) => (radians * 180) / Math.PI;

/** Places for people who are so far apart. */
export type Places = (apart: number) => readonly Standing[];

/** Places in rows round something that faces that way, the first row so far from it, all of them looking at it, no further round it than this to either side of straight before it, in degrees: `to` less than 0 and more. */
export function inRows(it: Standing, nearest: number, to: readonly [number, number]): Places {
  return (apart) =>
    Array.from({ length: ROWS }, (_, row) => nearest + row * apart)
      .flatMap((far) => {
        const [first, step] = [degrees(Math.asin(Math.min(1, LANE / far))), degrees(apart / far)];
        const angles = Array.from({ length: Math.max(0, Math.floor((Math.max(-to[0], to[1]) - first) / step) + 1) }, (_, nth) => first + nth * step);
        return angles.flatMap((angle) => [angle, -angle]).filter((angle) => angle >= to[0] && angle <= to[1]).map((angle) => besideOf({ ...it, turn: it.turn + angle }, { x: 0, out: far, turn: 180 }));
      })
      .map((place) => ({ ...place, turn: turnToward(place, it) }));
}

/** The same, off the road, for whoever is to be in nobody's way there. */
export const roundIt = (it: Standing, nearest: number, road: readonly GroundPoint[]): Places => (apart) => inRows(it, nearest, [-ROUND, ROUND])(apart).filter((place) => offRoad(road, place) >= OFF_THE_ROAD);
