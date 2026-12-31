import { eased } from "../../../../domain/shares";
import type { Route } from "../carrying";
import type { Stop } from "../mishaps/mishap";
import type { Bearers, Steps } from "../stretcher";
import { HANDS_COME_DOWN } from "../walking";
import { ASIDE } from "./aside";
import { BENDING } from "./bending";
import type { Deed } from "./deed";
import { Deeds } from "./deeds";
import type { Going } from "./pace";
import { Pace, slowed, standsStill } from "./pace";
import { Trail } from "./trail";

/** Nearer to where they stop than this, in metres, they are there. */
const THERE = 0.004;

/** What two with a stretcher do, one after another. */
export type Doing = "bend" | "lift" | "walk" | "see to it" | "aside" | "set down" | "stand";

/** How far they have come with all of it. */
export interface Progress extends Going {
  readonly doing: Doing;
  /** For how long they have been doing that, in seconds; nothing while they walk. */
  readonly since: number;
  /** How many of the stops that a mishap makes them have are behind them. */
  readonly seenTo: number;
}

/** What keeps them from going on: whether they stop where they are for whoever crosses their way, at what share of their usual pace they go behind whoever is slower, how far along it they are to wait, if anywhere, and whether they wait at its end, with those they set it down so for, until they are told to go on. */
export interface Held {
  readonly yields: boolean;
  readonly pace: number;
  readonly waitsAt: number | null;
  readonly waitsThere: boolean;
}

/** All that two with a stretcher do along a route, from one moment to the next. It changes nothing, so it says as well what is still to come. */
export class Course {
  readonly route: Route;
  readonly trail: Trail;
  private readonly pace: Pace;
  private readonly deeds: Deeds;

  constructor(route: Route, steps: Bearers<Steps>) {
    this.route = route;
    this.trail = new Trail(route.way);
    this.pace = new Pace(this.trail, Math.min(steps.front.stride, steps.rear.stride));
    this.deeds = new Deeds(route, this.trail, steps);
  }

  get begins(): Progress {
    return { doing: this.route.takesUp ? "bend" : "walk", since: 0, along: this.route.from, speed: 0, seenTo: 0 };
  }

  /** How far they are so many seconds later. */
  later(progress: Progress, seconds: number, held: Held): Progress {
    if (progress.doing === "walk") return this.walkedOn(progress, seconds, held);
    if (this.isWaitingThere(progress, held)) return progress;
    const [since, lasts] = [progress.since + seconds, this.lastsOf(progress)];
    return since < lasts ? { ...progress, since } : { ...progress, ...this.next(progress), since: since - lasts };
  }

  /** The same, for as long as it can be foreseen: null once they are done, or stand until somebody lets them go on. They are taken not to wait at the end of the way. */
  foreseen(progress: Progress, seconds: number, held: Held): Progress | null {
    if (this.isOver(progress) || this.isKept(progress, held)) return null;
    return this.later(progress, seconds, { ...held, waitsThere: false });
  }

  /** What they do where they stand, and for how long they have been at it; null while they carry it along, take it up, or have done with it all. */
  deedAt(progress: Progress): Deed | null {
    const stop = this.nextStop(progress);
    if (progress.doing === "see to it" && stop) return this.deeds.at(stop);
    return progress.doing === "set down" || progress.doing === "stand" ? this.deeds.setDown : null;
  }

  /** Whether they stand there with it until they are told to go on. */
  isWaitingThere({ doing, since }: Progress, { waitsThere }: Pick<Held, "waitsThere">): boolean {
    return waitsThere && doing === "set down" && since >= (this.deeds.setDown.waitsAfter ?? Infinity);
  }

  /** Whether the stretcher is where it is to stay: they come no further with it, but for what they do with it there. */
  isWhereItStays(progress: Progress): boolean {
    return this.isThere(progress) && (this.route.setDown.over === 0 || progress.doing === "stand" || (progress.doing === "set down" && progress.since >= (this.deeds.setDown.waitsAfter ?? 0)));
  }

  /** Whether whoever they carried lies where they were to be brought. */
  isDown({ doing, since }: Progress): boolean {
    return doing === "stand" || (doing === "set down" && since >= this.deeds.setDown.isDownAfter);
  }

  /** Whether they have come to the end of the way. */
  isThere({ doing }: Progress): boolean {
    return doing !== "walk" && doing !== "see to it" && !isTakenUp(doing);
  }

  /** Whether the bearers have nothing more to do. */
  isOver({ doing, since }: Progress): boolean {
    return doing === "stand" && since >= HANDS_COME_DOWN;
  }

  /** Whether something on this way has yet to go wrong, or to be put right. */
  isToGoWrong(progress: Progress): boolean {
    return this.nextStop(progress) !== undefined;
  }

  /** How far they have stepped aside from the way's end, in metres. */
  stepped(progress: Progress): number {
    if (!this.isThere(progress)) return 0;
    return this.route.aside * (progress.doing === "aside" ? eased(progress.since / this.lastsOf(progress)) : 1);
  }

  /** How far along they stand, or are going to, for a while: where they stop for somebody, and then where they are to wait. None while they go by. */
  standsAt(progress: Progress, { yields, waitsAt }: Held): readonly number[] {
    if (progress.doing === "see to it") return [progress.along];
    const stops = yields ? [standsStill(progress, this.stop(progress, waitsAt))] : [];
    return waitsAt === null || stops.some((at) => isAt(at, waitsAt)) ? stops : [...stops, waitsAt];
  }

  lastsOf(progress: Progress): number {
    switch (progress.doing) {
      case "bend":
        return BENDING.down;
      case "lift":
        return BENDING.lifting;
      case "aside":
        return (Math.abs(this.route.aside) / ASIDE.step) * ASIDE.lasts;
      case "see to it":
      case "set down":
        return this.deedAt(progress)?.lasts ?? 0;
      case "walk":
      case "stand":
        return Infinity;
    }
  }

  /** Goes on along the way, only as fast as they can still stop in time, or slow down for a bend. */
  private walkedOn(progress: Progress, seconds: number, { yields, pace, waitsAt }: Held): Progress {
    const stop = this.stop(progress, waitsAt);
    if (!isAt(progress.along, stop)) return { ...progress, ...(yields ? slowed(progress, seconds, stop) : this.pace.wentOn(progress, seconds, stop, pace)) };
    const stands = { ...progress, along: stop, speed: 0 };
    if (stop === this.nextStop(progress)?.along) return { ...stands, doing: "see to it" };
    return isAt(stop, this.route.way.long) ? { ...stands, doing: this.route.aside === 0 ? "set down" : "aside" } : stands;
  }

  private next({ doing, seenTo }: Progress): Pick<Progress, "doing" | "seenTo"> {
    if (doing === "see to it") return { doing: "walk", seenTo: seenTo + 1 };
    const next: Doing = doing === "bend" ? "lift" : doing === "lift" ? "walk" : doing === "aside" ? "set down" : "stand";
    return { doing: next, seenTo };
  }

  /** How far along the way they go before they stop. */
  private stop(progress: Progress, waitsAt: number | null): number {
    return Math.min(waitsAt ?? Infinity, this.nextStop(progress)?.along ?? this.route.way.long);
  }

  /** Where something that has gone wrong has them stop next. */
  private nextStop({ seenTo }: Progress): Stop | undefined {
    return this.route.mishap?.stops[seenTo];
  }

  /** Whether they stand still on their way until somebody lets them go on. */
  private isKept({ doing, along, speed }: Progress, { yields, waitsAt }: Held): boolean {
    return doing === "walk" && speed === 0 && (yields || (waitsAt !== null && isAt(along, waitsAt)));
  }
}

/** Whether they are still taking the stretcher up. */
export const isTakenUp = (doing: Doing): boolean => doing === "bend" || doing === "lift";

const isAt = (along: number, stop: number): boolean => Math.abs(along - stop) < THERE;
