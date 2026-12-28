import type { Room } from "../../../battle/room/room";
import type { Marker } from "../../road/cemetery";
import { graveOf } from "../../road/cemetery";
import type { GraveWork } from "../../road/graveWork";
import { isCovered, UNTOUCHED } from "../../road/graveWork";
import { besideOf } from "../../road/ground";
import type { Pose } from "../../road/poses";
import type { RoadPlan } from "../../road/roadPlan";
import type { Goings } from "../goings";
import type { Burial } from "../gravedigging";
import { Gravedigging } from "../gravedigging";
import type { MarkerPaths } from "../gravestones";
import type { Left } from "../performer";
import { wayToGrave } from "../routes";
import type { Comers, Homecomer } from "./comers";
import { isHome } from "./comers";
import type { PlaceKind, RestingPlace } from "./restingPlace";
import type { Brought } from "./trips";

/** Somebody brought to their grave, by its number, which is then marked. */
export interface ToGrave extends Brought {
  readonly grave: number;
  readonly marker: Marker;
}
export const isToGrave = (brought: Brought): brought is ToGrave => "grave" in brought;

/** Whoever sees to the dead, by their ids; null where there is nobody. */
export interface BurialHelpers {
  readonly priest: string | null;
  readonly gravedigger: string | null;
}

/** What burying somebody needs of the camp. */
interface Needs {
  readonly plan: RoadPlan;
  readonly goings: Goings;
  readonly comers: Pick<Comers, "all" | "isBusy">;
  readonly helpers: () => BurialHelpers;
  readonly markers: MarkerPaths;
}

/** Where the priest stands beside a grave to bless it, and how long that takes, in seconds. */
const BLESSING = { at: { x: 1.0, out: -0.1, turn: -90 }, takes: 6.6 } as const;

/** The graves that the dead are brought to: one is dug for each while they are on their way, the priest blesses them, and it is filled in and marked. What is done with a spade is `Gravedigging`. */
export class Burials implements PlaceKind {
  private readonly needs: Needs;
  private readonly digging: Gravedigging;
  private burials: readonly Burial[] = [];
  /** For how long the dead have been blessed, in seconds, by the numbers of their graves. */
  private readonly blessed = new Map<number, number>();

  constructor(needs: Needs) {
    this.needs = needs;
    this.digging = new Gravedigging(needs.goings, () => needs.helpers().gravedigger, needs.markers);
  }

  placeOf(brought: Brought): RestingPlace | null {
    if (!isToGrave(brought)) return null;
    const { grave } = brought;
    const { digging, needs: { plan } } = this;
    return {
      kind: this,
      isForTheDead: true,
      keepsStretcher: false,
      wayThere: (around, before, from) => wayToGrave(plan, graveOf(grave), around, Math.max(0, before - 1), from),
      get isReady() {
        return digging.isReady(grave);
      },
      hasCome: () => this.callPriest(grave),
      isSetDown: () => {},
      attend: (seconds) => this.bless(grave, seconds),
      get isTheirs() {
        return digging.isFilled(grave);
      },
      get isDone() {
        return digging.isMarked(grave);
      },
      // They are seen in their grave until earth covers them.
      get showsStretcher() {
        return !isCovered(digging.graves.get(grave) ?? UNTOUCHED);
      },
    };
  }

  get isGoingOn(): boolean {
    return this.digging.isGoingOn;
  }

  get rooms(): readonly Room[] {
    return this.digging.rooms;
  }

  moreAreBrought(): void {}

  fewerAreBrought(): void {
    this.dismissPriest();
  }

  see(comers: readonly Homecomer[]): void {
    this.burials = comers.flatMap(({ brought, doing, carrying }) => (isToGrave(brought) && doing !== "over" ? [{ grave: brought.grave, marker: brought.marker, isLetIn: carrying !== null && !carrying.isHeldUp, isLaid: doing === "left" }] : []));
    for (const grave of this.blessed.keys()) if (!this.isBuriedIn(grave)) this.blessed.delete(grave);
    this.digging.see(this.burials);
  }

  pass(seconds: number): void {
    this.digging.pass(seconds);
  }

  end(): void {
    const { priest, gravedigger } = this.needs.helpers();
    for (const helper of [priest, gravedigger]) if (helper !== null) this.needs.goings.putInPlace(helper);
    this.burials = [];
    this.blessed.clear();
    this.digging.end();
  }

  /** The graves of those who are still to be buried, by their numbers, and how far the work at each has got. */
  get graves(): ReadonlyMap<number, GraveWork> {
    return this.digging.graves;
  }

  /** Whether any of the dead isn't in their grave yet, or it has yet to be filled in and marked. */
  get isBurying(): boolean {
    return this.burials.length > 0;
  }

  /** Whether any of the dead isn't under the earth of their grave yet, whether or not that is marked. */
  get isLayingToRest(): boolean {
    return this.needs.comers.all.some((comer) => isToGrave(comer.brought) && !isHome(comer));
  }

  /** Whether what marks somebody's grave has yet to be set up there. */
  isUnmarked(grave: number): boolean {
    return this.isBuriedIn(grave);
  }
  /** The kind of marker of which none stands ready now, as it is on its way to a grave; null while one of each does. */
  get markerOut(): Marker | null {
    return this.digging.markerOut;
  }

  /** What whoever digs does at every moment of it, so that the spade goes with the earth; null for anybody else, and while nobody digs. */
  digs(id: string): Pose | null {
    return this.digging.poseOf(id);
  }

  /** Where somebody left what they hold, for now; null for whoever has it in hand. */
  leftBy(id: string): Left | null {
    return this.digging.leftBy(id);
  }

  private isBuriedIn(grave: number): boolean {
    return this.burials.some((burial) => burial.grave === grave);
  }

  private callPriest(grave: number): void {
    const { priest } = this.needs.helpers();
    if (priest !== null) this.needs.goings.send(priest, { ...besideOf(graveOf(grave), BLESSING.at), doing: "bless" });
  }

  /** The priest blesses the dead once there; says whether that is over. */
  private bless(grave: number, seconds: number): boolean {
    const { priest } = this.needs.helpers();
    if (priest !== null) {
      if (!this.needs.goings.isInPlace(priest)) return false;
      const since = (this.blessed.get(grave) ?? 0) + seconds;
      this.blessed.set(grave, since);
      if (since < BLESSING.takes) return false;
    }
    this.dismissPriest();
    return true;
  }

  /** The priest goes back to where they belong, unless they carry somebody themselves: then they go where that takes them. */
  private dismissPriest(): void {
    const { priest } = this.needs.helpers();
    if (priest !== null && !this.needs.comers.isBusy(priest)) this.needs.goings.send(priest, null);
  }
}
