import type { ThingEngine } from "../../engine/thingEngine";
import type { Sight } from "../../space/eye";
import { Vector3 } from "../../space/vector3";
import type { CampTarget } from "../campScene";
import type { CampBand } from "../people/campBand";
import type { BuildingSites } from "../raising/buildingSites";
import type { RoadCamera } from "../view/roadCamera";
import type { CampModels } from "./campModels";
import type { Cemetery } from "./cemetery";
import type { Furnishings } from "./furnishings";
import type { Notices } from "./notices";

/** What of the camp can be seen, and by whom. */
interface Seen {
  readonly things: Pick<ThingEngine, "firstMet">;
  readonly camera: RoadCamera;
  readonly models: CampModels;
  readonly sites: BuildingSites;
  readonly band: CampBand;
  readonly furnishings: Furnishings;
  readonly notices: Notices;
  readonly cemetery: Cemetery;
}

/** What the pointer meets in the camp: how much of the picture each thing covers, and what is seen first in any direction. */
export class Outlines {
  private readonly seen: Seen;

  constructor(seen: Seen) {
    this.seen = seen;
  }

  /** The points of a thing furthest out on every side: what it covers, from wherever it is seen. None until it is drawn, and for what is a mark on the picture alone. */
  of(target: CampTarget): readonly Vector3[] {
    const { sites, models, furnishings, notices, band } = this.seen;
    switch (target.kind) {
      case "building":
        return sites.outlineOf(target.id);
      case "missions":
        return furnishings.board === null ? [] : models.outlineOf(furnishings.board);
      case "notice":
        return notices.outlineOf(target.id);
      case "tally":
        return furnishings.tally === null ? [] : models.outlineOf(furnishings.tally);
      case "hell":
        return furnishings.face;
      case "fighter":
      case "villager":
        return band.roomOf(target.id);
      // A relic says so itself, by the place it lies in, and so does what the stray has brought.
      case "relic":
      case "find":
      case "hire":
        return [];
    }
  }

  /** The same of the grave of one of the dead, from when it is dug. */
  ofGrave(id: string): readonly Vector3[] {
    return this.seen.cemetery.outlineOf(id);
  }

  /** What the viewer looking this way sees first of what stands in the camp and of the ground, and where; null for the sky. */
  firstSeen(way: Sight): Vector3 | null {
    const { things, camera } = this.seen;
    // The cemetery's fences and graves, of which there are many, are low enough to look at the ground there.
    const spots = [things.firstMet(way), camera.groundMet(way)].filter((spot) => spot !== null);
    return spots.toSorted((one, other) => Vector3.Distance(one, way.origin) - Vector3.Distance(other, way.origin))[0] ?? null;
  }
}
