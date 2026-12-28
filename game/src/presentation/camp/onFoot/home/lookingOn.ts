import { fractionOf } from "../../../battle/fraction";
import type { Doing } from "../../road/gathering";
import type { GroundPoint, Standing } from "../../road/ground";
import { besideOf, turnToward } from "../../road/ground";
import { offRoad } from "../../road/roadPlan";
import { POSES } from "../../road/poses";
import type { Goings } from "../goings";

/** Nobody stands before something that is looked at, nor in the way of whoever is busy there: so far to either side of its middle is left free, in metres. */
const LANE = 1.1;
/** They stand round it no further to its side than this, in degrees from straight before it, and in so many rows. */
const ROUND = 72;
const ROWS = 4;
/** How far from the road's middle they stand at least, in metres: others go by there, with stretchers too. */
const OFF_THE_ROAD = 2;

/** Something to look on at: where one may stand for that, the best place first, given how far apart people have to be, what they do there, and at how many rounds of steps a second they go there, unless as usual. */
export interface Sight {
  readonly places: (apart: number) => readonly Standing[];
  readonly doings: readonly Doing[];
  readonly rounds?: number;
}

/** Places in rows round something that faces that way, the first row so far from it, all of them looking at it. */
export function roundIt(it: Standing, nearest: number, road: readonly GroundPoint[]): Sight["places"] {
  return (apart) =>
    Array.from({ length: ROWS }, (_, row) => nearest + row * apart)
      .flatMap((far) => {
        const [first, step] = [Math.asin(Math.min(1, LANE / far)), apart / far].map((angle) => (angle * 180) / Math.PI) as [number, number];
        const angles = Array.from({ length: Math.max(0, Math.floor((ROUND - first) / step) + 1) }, (_, nth) => first + nth * step);
        return angles.flatMap((angle) => [angle, -angle]).map((angle) => besideOf({ ...it, turn: it.turn + angle }, { x: 0, out: far, turn: 180 }));
      })
      .filter((place) => offRoad(road, place) >= OFF_THE_ROAD)
      .map((place) => ({ ...place, turn: turnToward(place, it) }));
}

/** Those who look on at something: each sent to a place of their own, and in the end to where they belong. */
export class LookingOn {
  private readonly goings: Goings;
  /** Whether somebody is needed for something else by now, such as to carry a stretcher. */
  private readonly isNeeded: (id: string) => boolean;
  private there: readonly string[] = [];

  constructor(goings: Goings, isNeeded: (id: string) => boolean) {
    this.goings = goings;
    this.isNeeded = isNeeded;
  }

  /** What somebody does as they look on: each their own thing. */
  static doingOf(id: string, { doings }: Pick<Sight, "doings">): Doing {
    return doings[Math.floor(fractionOf(id) * doings.length)] ?? "stand";
  }

  /** Sends somebody to look on, where nobody is in anybody's way; whoever finds no such place goes where they belong. False while it isn't known yet how much room they take there. */
  call(id: string, sight: Sight, apart: number): boolean {
    const doing = LookingOn.doingOf(id, sight);
    const place = this.goings.firstClear(id, sight.places(apart), POSES[doing]);
    if (place === "not yet") return false;
    if (!place) return true;
    this.goings.send(id, { ...place, doing, ...(sight.rounds && { rounds: sight.rounds }) });
    this.there = [...this.there, id];
    return true;
  }

  /** Whether all of them have come to their places. */
  get areThere(): boolean {
    this.keepThose();
    return this.there.every((id) => this.goings.isInPlace(id));
  }

  get isAnybody(): boolean {
    this.keepThose();
    return this.there.length > 0;
  }

  /** They go where they belong. */
  leave(): void {
    this.keepThose();
    for (const id of this.there) this.goings.send(id, null);
    this.there = [];
  }

  /** They are where they belong at once. */
  end(): void {
    for (const id of this.there) this.goings.putInPlace(id);
    this.there = [];
  }

  /** Whoever is gone, or needed elsewhere, looks on no more. */
  private keepThose(): void {
    this.there = this.there.filter((id) => this.goings.ownPlaceOf(id) !== null && !this.isNeeded(id));
  }
}
