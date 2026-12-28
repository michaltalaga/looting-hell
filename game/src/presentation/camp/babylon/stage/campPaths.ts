import type { Room } from "../../../battle/room/room";
import type { Goings, Paths } from "../../onFoot/goings";
import type { Helpers, HomecomingPaths } from "../../onFoot/home/broughtHome";
import type { Burials } from "../../onFoot/home/burials";
import type { WalkHomePaths } from "../../onFoot/home/walkHome";
import type { Homecoming } from "../../onFoot/homecoming";
import { BY_STRETCHER } from "../../onFoot/routes";
import type { Obstacle } from "../../onFoot/wayRound";
import { roomsOf } from "../../people/bandRooms";
import { bearersSteps, walkerOf } from "../../people/bandWalker";
import type { CampBand } from "../../people/campBand";
import type { CampLook } from "../../road/campLook";
import type { Ladder } from "../../road/gathering";
import type { RoadPlan } from "../../road/roadPlan";
import type { ThingRooms } from "../thingRooms";
import type { CampFigures } from "./campFigures";

/** What a camp is made of for whoever goes through it. */
interface Camp {
  readonly plan: RoadPlan;
  readonly look: Pick<CampLook, "cemeteryLife">;
  readonly band: CampBand;
  readonly figures: CampFigures;
  readonly things: ThingRooms;
  /** Where nobody walks whatever they are like. */
  readonly fences: () => readonly Obstacle[];
  readonly onLoft: (ladder: Ladder) => readonly Room[];
}

/** What ways through this camp have to reckon with: how those who go there walk and how much room they take, as measured on their figures, and what stands there, as measured on the models. */
export class CampPaths {
  private readonly camp: Camp;
  /** Whether it is known how much room everything takes: nobody sets off before. */
  private isMeasured = false;

  constructor(camp: Camp) {
    this.camp = camp;
  }

  /** Measures one more of the things there: the room that has come to be taken, or null once all is measured. */
  measure(): Room | null {
    const newlyTaken = this.camp.things.measureNext();
    this.isMeasured = newlyTaken === null;
    return newlyTaken;
  }

  /** For whoever goes about; `brought`: the room that those take who are brought home. */
  onFoot(brought: () => readonly Room[]): Paths {
    const { band, figures, things, fences, onLoft } = this.camp;
    return {
      walker: walkerOf(band, (id) => figures.of(id)),
      hasReady: (id, moves) => this.hasReady(id, moves, true),
      rooms: roomsOf(band, (id) => figures.of(id)),
      things: () => [...things.all, ...brought()],
      fences,
      onLoft,
    };
  }

  /** For whoever is brought home, and those who see to them there. */
  withStretchers(goings: Goings, helpers: Helpers, isAnybodyGathering: () => boolean): HomecomingPaths {
    const { plan, look, band, figures, things } = this.camp;
    return {
      plan,
      goings,
      // Nobody sees them wait behind the gate of Hell.
      hasReady: (id, moves) => this.hasReady(id, moves, false),
      stepsOf: (id, bearer) => {
        const figure = figures.of(id);
        return figure ? bearersSteps(band, figure, bearer) : null;
      },
      isAnybodyToCome: () => isAnybodyGathering() || goings.isAnybodyToCome,
      // Those before them with a stretcher will have gone on by then.
      inTheWayOf: (id) => goings.inTheWayOf(id, BY_STRETCHER, things.all),
      markers: {
        stock: look.cemeteryLife.stock,
        hasReady: (id, moves, bears) => band.hasBorne(bears) && this.hasReady(id, moves, false),
        roomLeft: (id, left) => {
          const figure = figures.of(id);
          return figure ? band.laidDown.roomLeft(figure, left) : [];
        },
      },
      helpers: () => helpers,
    };
  }

  /** For those who come home on their own feet, and a relic they bring. */
  homeOnFoot(goings: Goings, homecoming: Homecoming, burials: Burials, windowOf: WalkHomePaths["windowOf"]): WalkHomePaths {
    return {
      plan: this.camp.plan,
      goings,
      // The player looks at an empty road until they come.
      hasReady: (id, moves) => this.hasReady(id, moves, true),
      windowOf,
      isBusy: (id) => homecoming.isBusy(id),
      isLayingToRest: () => burials.isLayingToRest,
    };
  }

  private hasReady(id: string, moves: readonly string[], isInSight: boolean): boolean {
    const figure = this.camp.figures.of(id);
    return this.isMeasured && (!figure || this.camp.band.hasReady(figure, moves, isInSight));
  }
}
