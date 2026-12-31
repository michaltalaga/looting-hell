import type { Standing } from "../../road/ground";
import type { Route } from "../carrying";
import type { Stop } from "../mishaps/mishap";
import type { SetDown } from "../settingDown/settingDown";
import type { Bearers, Steps } from "../stretcher";
import { aside, byBearer } from "../stretcher";
import type { Deed, Two } from "./deed";
import type { Trail } from "./trail";

/** What two do with their stretcher wherever they stand for a while on a route. Each is worked out as it is asked for the first time, as their steps take a while. */
export class Deeds {
  private readonly route: Route;
  private readonly trail: Trail;
  private readonly steps: Bearers<Steps>;
  private readonly atStops = new Map<Stop, Deed>();
  private atTheEnd: SetDown | null = null;

  constructor(route: Route, trail: Trail, steps: Bearers<Steps>) {
    this.route = route;
    this.trail = trail;
    this.steps = steps;
  }

  /** What they do where something that has gone wrong has them stop. */
  at(stop: Stop): Deed {
    const deed = this.atStops.get(stop) ?? stop.doneBy(this.twoAt(stop.along, 0));
    this.atStops.set(stop, deed);
    return deed;
  }

  /** How they set it down at the end of the way, once they have stepped aside from there. */
  get setDown(): SetDown {
    const { setDown, way, aside: steps } = this.route;
    this.atTheEnd ??= setDown.doneBy(this.twoAt(way.long, steps));
    return this.atTheEnd;
  }

  private twoAt(along: number, left: number): Two {
    const { way } = this.route;
    const place = (at: Standing) => ({ ...at, ...aside(at, left) });
    return { places: { front: place(way.at(along)), rear: place(this.trail.at(along)) }, goes: byBearer((bearer) => this.steps[bearer].goes) };
  }
}
