import type { Scene } from "@babylonjs/core";
import { engineRay } from "../../../battle/babylon/engineSpace";
import type { Sight } from "../../../space/eye";
import { Vector3 } from "../../../space/vector3";
import type { CampTarget } from "../../campScene";
import type { CampBand } from "../../people/campBand";
import type { CampModels } from "../campModels";
import type { BuildingSites } from "../raising/buildingSites";
import type { RoadCamera } from "../roadCamera";
import type { Cemetery } from "./cemetery";
import type { Furnishings } from "./furnishings";

/** What of the camp can be seen, and by whom. */
interface Seen {
  readonly scene: Scene;
  readonly camera: RoadCamera;
  readonly models: CampModels;
  readonly sites: BuildingSites;
  readonly band: CampBand;
  readonly furnishings: Furnishings;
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
    const { sites, models, furnishings, band } = this.seen;
    switch (target.kind) {
      case "building":
        return sites.outlineOf(target.id);
      case "missions":
        return furnishings.board === null ? [] : models.outlineOf(furnishings.board);
      case "hell":
        return furnishings.face;
      case "fighter":
      case "villager":
        return band.roomOf(target.id);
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
    const { scene, models, camera } = this.seen;
    // Copies of one model stand elsewhere than their mesh says; they are the cemetery's fences and graves, low enough to look at the ground there.
    const drawn = new Set(models.drawn.filter((mesh) => !mesh.hasThinInstances));
    const met = scene.pickWithRay(engineRay(way), (mesh) => drawn.has(mesh))?.pickedPoint;
    const spots = [met && Vector3.of(met), camera.groundMet(way)].filter((spot): spot is Vector3 => Boolean(spot));
    return spots.toSorted((one, other) => Vector3.Distance(one, way.origin) - Vector3.Distance(other, way.origin))[0] ?? null;
  }
}
