import { fractionOf } from "../../../battle/fraction";
import type { Doing } from "../../road/gathering";
import { POSES } from "../../road/poses";
import type { Goings } from "../goings";
import type { Places } from "./rows";

/** What people do who see a relic set in, and who see somebody buried. */
export const WATCHING: readonly Doing[] = ["stand", "pray", "fold-arms", "stand"];
export const MOURNING: readonly Doing[] = ["pray", "stand", "pray"];

/** Something to look on at: where one may stand for that, the best place first, given how far apart people have to be, what they do there, and at how many rounds of steps a second they go there, unless as usual. */
export interface Sight {
  readonly places: Places;
  readonly doings: readonly Doing[];
  readonly rounds?: number;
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

  /** Sends somebody to look on, where nobody is in anybody's way, as they come and as they go; whoever finds no such place goes where they belong. False while it isn't known yet how much room they take there. */
  call(id: string, sight: Sight, apart: number): boolean {
    const doing = LookingOn.doingOf(id, sight);
    const place = this.goings.firstToStayAt(id, sight.places(apart), POSES[doing]);
    if (place === "not yet") return false;
    if (!place) {
      this.goings.send(id, null);
      return true;
    }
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
