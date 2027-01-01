import { Vector3 } from "../../space/vector3";
import { apart } from "../../battle/room/lines";
import type { Room } from "../../battle/room/room";
import type { SceneBuilding } from "../campScene";
import { thingOf } from "../onFoot/inTheWay";
import { highUp } from "../onFoot/ladders";
import type { BuildingSites } from "../raising/buildingSites";
import type { arrangeBand } from "../road/arrangeBand";
import { worksOf } from "../road/buildingWorks";
import type { CampLook } from "../road/campLook";
import type { Ladder } from "../road/gathering";
import type { GroundPoint } from "../road/ground";
import { besideOf } from "../road/ground";
import type { TallThing } from "../road/headroom";
import { groundUnderfoot } from "../road/roadLand";
import type { RoadPlan } from "../road/roadPlan";
import { waitingLife } from "../road/waitingThere";
import type { CampModels } from "./campModels";
import type { Stand } from "./stands";
import { standsIn } from "./stands";
import { WALKED_INTO } from "./thingRooms";

/** A building's ladders are no further from its middle than this, in metres. */
const ITS_LADDERS = 4;
/** The room that somebody takes in a picture: so far to either side of their middle, and so high, in metres. */
const SOMEBODY = { aside: 0.5, tall: 1.9 } as const;

/** A building that stands, and what goes on at it. */
type Lively = Parameters<typeof arrangeBand>[2][number];

/** The buildings on their plots along the road, and what people have to know of them: what goes on at each, what they walk into there, and what is up its ladders. */
export class Buildings {
  private readonly models: CampModels;
  private readonly plan: RoadPlan;
  private readonly look: CampLook;
  private readonly sites: BuildingSites;
  /** Those somebody waits for on their plot. */
  private waitedFor: ReadonlySet<string> = new Set();

  constructor(models: CampModels, plan: RoadPlan, look: CampLook, sites: BuildingSites) {
    this.models = models;
    this.plan = plan;
    this.look = look;
    this.sites = sites;
  }

  /** Puts every building on its plot as it is now, those that changed built or torn down for the player to see. */
  build(buildings: readonly SceneBuilding[]): void {
    for (const building of buildings) {
      const plot = this.plotOf(building.id);
      if (plot) this.sites.show(building.id, worksOf(this.look, building), { x: plot.x, z: plot.z, turn: plot.turn, scale: plot.scale, height: this.plan.heightAt(plot) });
    }
  }

  /** Those of them that stand, at least in part, and the plots where somebody waits for one, until it does. */
  lively(buildings: readonly SceneBuilding[]): readonly Lively[] {
    this.waitedFor = new Set(buildings.filter(({ id, comer }) => comer !== null && this.sites.levelOf(id) === 0).map(({ id }) => id));
    return buildings.flatMap(({ id, comer }) => {
      const plot = this.plotOf(id);
      const level = this.sites.levelOf(id);
      const life = this.look.lifeAt(id);
      if (!plot || (level === 0 && comer === null)) return [];
      return [comer === null || !this.waitedFor.has(id) ? { plot, level, life, isWhole: this.sites.isWhole(id) } : { plot, level: 1, life: waitingLife(this.look.waiting, { id, comer, life }), isWhole: true }];
    });
  }

  /** The corners of the room somebody takes who waits on a plot for what they want built there; none where nobody does. */
  whoWaits(building: string): readonly Vector3[] {
    const plot = this.plotOf(building);
    if (!plot || !this.waitedFor.has(building)) return [];
    const at = besideOf(plot, this.look.waiting.keeper, plot.scale);
    const ground = this.plan.heightAt(at);
    return [-SOMEBODY.aside, SOMEBODY.aside].flatMap((aside) => [0, SOMEBODY.tall].map((up) => new Vector3(at.x + aside, ground + up, at.z)));
  }

  /** The places for things in a building, and which way it faces: none until all of it stands. */
  standsIn(building: string): readonly (Stand & { readonly turn: number })[] {
    const plot = this.plotOf(building);
    if (!plot || !this.sites.isWhole(building)) return [];
    return this.sites.namesOf(building).flatMap((name) => standsIn(this.models.partsOf(name) ?? [])).map((stand) => ({ ...stand, turn: plot.turn }));
  }

  /** Whether a building has yet to stand there as it is to: it is being put up or torn down, or its model is still loading. */
  isOnItsWay(building: string): boolean {
    return this.sites.isBusy(building) || this.sites.namesOf(building).some((name) => this.models.partsOf(name) === null);
  }

  /** What they are put down under. */
  get names(): readonly string[] {
    return this.plan.plots.flatMap(({ id }) => this.sites.namesOf(id));
  }

  /** What the viewer goes over, not through. */
  get tall(): readonly TallThing[] {
    return this.plan.plots.map((plot) => ({ room: thingOf(this.sites.cornersOf(plot.id), plot), top: this.sites.topOf(plot.id) ?? 0 }));
  }

  /** Whether anybody is still up on this building, as `isAnybodyUp` says of any place. */
  isClimbed(building: string, isAnybodyUp: (by: GroundPoint, reach: number) => boolean): boolean {
    const plot = this.plotOf(building);
    return plot !== undefined && isAnybodyUp(plot, ITS_LADDERS);
  }

  /** The room that all takes that stands on the loft this ladder leads up to. */
  onLoft(ladder: Ladder): readonly Room[] {
    const plot = this.plan.plots.find((candidate) => apart(candidate, ladder) < ITS_LADDERS);
    return (plot ? this.sites.namesOf(plot.id) : []).map((name) => this.models.roomOf(name, WALKED_INTO, groundUnderfoot(this.plan, ladder) + highUp(ladder)));
  }

  private plotOf(building: string) {
    return this.plan.plots.find(({ id }) => id === building);
  }
}
