import type { Vector3 } from "../../space/vector3";
import { thingOf } from "../onFoot/inTheWay";
import type { CampLook } from "../road/campLook";
import type { TallThing } from "../road/headroom";
import { groundUnderfoot } from "../road/roadLand";
import type { RoadPlan } from "../road/roadPlan";
import type { CampModels } from "./campModels";

const nameOf = (id: string) => `notice ${id}`;

/** The notices at the gate of Hell, each up for as long as there is one, where this camp has a place for it. */
export class Notices {
  private readonly models: CampModels;
  private readonly plan: RoadPlan;
  private readonly look: Pick<CampLook, "noticeAt" | "sceneryModel">;
  /** Those up now, by id. */
  private up: readonly string[] = [];

  constructor(models: CampModels, plan: RoadPlan, look: Pick<CampLook, "noticeAt" | "sceneryModel">) {
    this.models = models;
    this.plan = plan;
    this.look = look;
  }

  /** Puts up these, and takes the others down. */
  settle(ids: readonly string[]): void {
    for (const id of this.up) if (!ids.includes(id)) this.models.remove(nameOf(id));
    this.up = ids.filter((id) => this.look.noticeAt(id));
    for (const id of this.up) {
      const place = this.look.noticeAt(id);
      if (place) this.models.place(nameOf(id), { ...place, model: this.look.sceneryModel(place.model), height: groundUnderfoot(this.plan, place) });
    }
  }

  get names(): readonly string[] {
    return this.up.map(nameOf);
  }

  /** What one covers, from wherever it is seen. */
  outlineOf(id: string): readonly Vector3[] {
    return this.models.outlineOf(nameOf(id));
  }

  /** What the viewer goes over, not through. */
  get tall(): readonly TallThing[] {
    return this.up.flatMap((id) => {
      const place = this.look.noticeAt(id);
      return place ? [{ room: thingOf(this.models.cornersOf(nameOf(id)), place), top: this.models.topOf(nameOf(id)) ?? 0 }] : [];
    });
  }
}
