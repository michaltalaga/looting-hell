import type { Vector3 } from "@babylonjs/core";
import type { RoadSpot } from "../road/whereabouts";
import type { PicturePart, RoadCamera } from "./roadCamera";

/** How long they still look at it once it is done, in seconds. */
const LINGERS = 1.2;

/** Takes the viewer up the road to a building that changes, and back to where they were once it is done, unless they went elsewhere meanwhile. Where several change at once they stay, as all are seen from afar. */
export class Onlooker {
  private readonly camera: RoadCamera;
  private readonly clear: () => PicturePart;
  private readonly watched = new Set<string>();
  /** Where the viewer came from, and where they were taken; null while they are where they went themselves. */
  private walk: { readonly from: RoadSpot; readonly to: RoadSpot } | null = null;
  /** How long until they go back, in seconds; null until the work is done. */
  private lingers: number | null = null;

  /** `clear`: the part of the picture that nothing is laid over now, such as the building's card. */
  constructor(camera: RoadCamera, clear: () => PicturePart) {
    this.camera = camera;
    this.clear = clear;
  }

  /** Something is to change at a building, which takes the room between these corners. */
  watch(id: string, corners: readonly Vector3[]): void {
    this.watched.add(id);
    this.lingers = null;
    if (this.watched.size > 1) return this.goBack();
    const from = this.walk && this.camera.bound === this.walk.to ? this.walk.from : this.camera.bound;
    this.camera.watch(corners, this.clear());
    this.walk = { from, to: this.camera.bound };
  }

  /** The work there is done. */
  done(id: string): void {
    this.watched.delete(id);
    if (this.watched.size === 0) this.lingers = LINGERS;
  }

  /** Whether they are still on their way to what they are to watch. */
  get isComing(): boolean {
    return this.watched.size > 0 && this.walk !== null && this.camera.bound === this.walk.to && !this.camera.isThere;
  }

  /** Whether something is being watched, or has just been done. */
  get isWatching(): boolean {
    return this.watched.size > 0 || this.lingers !== null;
  }

  update(seconds: number): void {
    if (this.lingers === null) return;
    this.lingers -= seconds;
    if (this.lingers > 0) return;
    this.lingers = null;
    this.goBack();
  }

  private goBack(): void {
    if (this.walk && this.camera.bound === this.walk.to) this.camera.goTo(this.walk.from);
    this.walk = null;
  }
}
