import type { RelicModel } from "../../../../application/view/relicModel";
import type { Vector3 } from "../../../space/vector3";
import type { SceneBuilding } from "../../campScene";
import type { WindowFor } from "../../onFoot/home/relicWindow";
import type { CampLook } from "../../road/campLook";
import { besideOf } from "../../road/ground";
import type { RoadPlan } from "../../road/roadPlan";
import type { Thing } from "../../road/thing";
import { SUNK } from "../../road/thing";
import type { CampModels } from "../campModels";
import { groundUnderfoot } from "../roadLand";
import type { Buildings } from "./buildings";

/** What of all that stands in the camp is a relic in its place, by the names they are put down under. */
const RELIC = /^relic /;
/** Whoever sets a relic in its window stands on the ground so far before that, in metres. */
const BEFORE_IT = 1;

/** A relic a band keeps, and which place it has in its building: that of how manieth it came in. */
interface Kept {
  readonly building: string;
  readonly relic: RelicModel;
  readonly place: number;
}

/** A relic that is to be seen in its place, by the name it is put down under, and between which corners. */
export interface SeenRelic extends Omit<Kept, "place"> {
  readonly name: string;
  readonly min: Vector3;
  readonly max: Vector3;
}

const nameOf = ({ building, place }: Kept) => `relic ${building} ${place}`;

/** The relics a band keeps, where the building they lie in shows them: in the places its model has for them, filled in the order they came in. One that has no places, or none left, shows no more of them. */
export class Relics {
  private readonly models: CampModels;
  private readonly plan: RoadPlan;
  private readonly look: CampLook;
  private readonly buildings: Buildings;
  private kept: readonly Kept[] = [];
  /** The one that is still on its way to its place, by its id. */
  private out: string | null = null;

  constructor(models: CampModels, plan: RoadPlan, look: CampLook, buildings: Buildings) {
    this.models = models;
    this.plan = plan;
    this.look = look;
    this.buildings = buildings;
  }

  /** What lies in each building from now on. */
  settle(buildings: readonly SceneBuilding[]): void {
    this.kept = buildings.flatMap(({ id, relics }) => relics.filter(({ lootId }) => this.look.relicModel(lootId) !== null).map((relic, place) => ({ building: id, relic, place })));
    this.put();
  }

  /** Has the one that came in last of this kind not be seen in its place, as somebody still brings it there; null: all of them are there. */
  keepOut(lootId: string | null): void {
    if (this.out === lootId) return;
    this.out = lootId;
    this.put();
  }

  /** Those that are to be seen in their places now. */
  get seen(): readonly SeenRelic[] {
    return this.kept.flatMap((kept) => {
      const name = nameOf(kept);
      const bounds = this.models.isShown(name) && this.models.outlineOf(name).length > 0 ? this.models.boundsOf(name) : null;
      return bounds ? [{ name, building: kept.building, relic: kept.relic, ...bounds }] : [];
    });
  }

  /** Has each relic be in its place, once the building stands whole there; it is out of the way while that is put up, or comes down. */
  put(): void {
    const outside = this.lastOf(this.out);
    const inPlace = new Map<string, { readonly thing: Thing; readonly isThere: boolean }>(this.kept.flatMap((kept) => this.inPlace(kept).map((thing) => [nameOf(kept), { thing, isThere: kept !== outside }] as const)));
    for (const [name, { thing, isThere }] of inPlace) {
      this.models.place(name, thing);
      // One on its way is ready there already, so that it can be seen from the very moment it is let go of.
      this.models.show(name, isThere);
    }
    this.models.keepOnly((name) => !RELIC.test(name) || inPlace.has(name));
  }

  /** Where whoever brings this relic is to set it in. */
  windowOf(lootId: string): WindowFor {
    const kept = this.lastOf(lootId);
    if (!kept) return null;
    if (this.buildings.isOnItsWay(kept.building)) return "not yet";
    const stand = this.buildings.standsIn(kept.building)[kept.place];
    if (!stand) return null;
    const { at: { x, y, z }, turn, wide, tall, deep } = stand;
    return { x, z, turn, height: y, over: y - groundUnderfoot(this.plan, besideOf({ x, z, turn }, { x: 0, out: BEFORE_IT, turn: 0 })), fits: { wide, tall, deep } };
  }

  private lastOf(lootId: string | null): Kept | undefined {
    return this.kept.findLast(({ relic }) => relic.lootId === lootId);
  }

  private inPlace({ building, relic: { lootId }, place }: Kept): readonly Thing[] {
    const [model, stand] = [this.look.relicModel(lootId), this.buildings.standsIn(building)[place]];
    // It stands on a floor, so it doesn't sink into the ground as what stands there does.
    return model && stand ? [{ model, x: stand.at.x, z: stand.at.z, height: stand.at.y + SUNK, turn: stand.turn, fits: stand }] : [];
  }
}
