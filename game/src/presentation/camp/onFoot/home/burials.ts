import type { Room } from "../../../battle/room/room";
import type { Marker } from "../../road/cemetery";
import type { GraveWork } from "../../road/graveWork";
import { isCovered, UNTOUCHED } from "../../road/graveWork";
import type { Pose } from "../../road/poses";
import type { RoadPlan } from "../../road/roadPlan";
import type { Goings } from "../goings";
import { GraveWays } from "../graveWays";
import type { Burial } from "../gravedigging";
import { Gravedigging } from "../gravedigging";
import type { MarkerPaths } from "../gravestones";
import type { Left } from "../performer";
import { wayToGrave } from "../routes";
import { BY_ROPES } from "../settingDown/byRopes";
import { TIPPED } from "../settingDown/tipped";
import type { Eulogize } from "./blessings";
import { Blessings } from "./blessings";
import type { Comers, Homecomer } from "./comers";
import { isHome } from "./comers";
import type { PlaceKind, RestingPlace } from "./restingPlace";
import type { Brought } from "./trips";
import type { HasDrollery } from "./whatGoesWrong";
import { DROLLERIES } from "./whatGoesWrong";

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
  readonly hasDrollery: HasDrollery;
  readonly eulogize: Eulogize;
}

/**
 * The graves that the dead are brought to, each as soon as nothing at theirs or on the way there is in anybody's way: one is
 * dug for each while they are on their way, the priest blesses them, and it is filled in and marked. What is done with a
 * spade is `Gravedigging`, and what the priest does `Blessings`.
 */
export class Burials implements PlaceKind {
  private readonly needs: Needs;
  private readonly digging: Gravedigging;
  private readonly blessings: Blessings;
  private burials: readonly Burial[] = [];

  constructor(needs: Needs) {
    this.needs = needs;
    const ways = new GraveWays(needs.plan.graveyard);
    const digging = this.digging = new Gravedigging(needs.goings, ways, () => needs.helpers().gravedigger, needs.markers);
    this.blessings = new Blessings({ ...needs, ways, priest: () => needs.helpers().priest, roomToDig: (grave) => digging.roomAt(grave) });
  }

  placeOf(brought: Brought): RestingPlace | null {
    if (!isToGrave(brought)) return null;
    const { grave } = brought;
    const { digging, blessings, needs: { plan, hasDrollery } } = this;
    const isTheirTurn = () => this.isTurnOf(grave);
    const setDown = () => (hasDrollery(DROLLERIES.tippedIn) ? TIPPED : BY_ROPES);
    return {
      kind: this,
      isForTheDead: true,
      keepsStretcher: false,
      get setDown() {
        return setDown();
      },
      wayThere: (around, before, from) => wayToGrave(plan, grave, around, Math.max(0, before - 1), from, setDown()),
      get isReady() {
        return isTheirTurn() && digging.isReady(grave);
      },
      hasCome: () => blessings.haveCome(grave, setDown()),
      isSetDown: () => {},
      attend: () => blessings.isBlessed(grave),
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

  moreAreBrought(): void {
    this.blessings.moreAreBrought();
  }

  fewerAreBrought(): void {}

  see(comers: readonly Homecomer[]): void {
    this.burials = comers.flatMap(({ brought, doing, carrying }) => (isToGrave(brought) && doing !== "over" ? [{ grave: brought.grave, marker: brought.marker, isLetIn: carrying !== null && !carrying.isHeldUp, isLaid: doing === "left" }] : []));
    this.digging.see(this.burials);
    this.blessings.see(comers.flatMap(({ brought, doing }) => (isToGrave(brought) && doing !== "over" ? [{ id: brought.id, grave: brought.grave, isLaid: doing === "left" }] : [])));
  }

  pass(seconds: number): void {
    this.digging.pass(seconds);
    this.blessings.pass(seconds);
  }

  end(): void {
    const { gravedigger } = this.needs.helpers();
    if (gravedigger !== null) this.needs.goings.putInPlace(gravedigger);
    this.burials = [];
    this.blessings.end();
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

  /** Whether everybody brought before them is on the last of the way to theirs, or there: nobody overtakes anybody. */
  private isTurnOf(grave: number): boolean {
    return this.burials.slice(0, this.burials.findIndex((burial) => burial.grave === grave)).every(({ isLetIn }) => isLetIn);
  }
}
