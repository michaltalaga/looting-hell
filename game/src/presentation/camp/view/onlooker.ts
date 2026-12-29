import type { Vector3 } from "../../space/vector3";
import type { CampView } from "../road/campView";
import type { Whereabouts } from "../road/whereabouts";
import type { PicturePart, RoadCamera } from "./roadCamera";

/** How long they still look at it once it is done, in seconds. */
const LINGERS = 1.2;
/** The viewer comes no nearer than this, in metres: to a building they look at, so that what is on it can be told apart, and to one that goes up or comes down, so that all of it is seen, and what flies about. */
const NEAREST = { visited: 7, watched: 15 } as const;

/** What stands in the camp to be come up to, as far as whoever does has to know. */
export interface Standing {
  /** The corners of what stands there, or stood there and will, all of which is to be seen; none until it has loaded. */
  cornersOf(id: string): readonly Vector3[];
  topOf(id: string): number | null;
  /** Whether it is about to change, or changing. */
  isBusy(id: string): boolean;
}

/**
 * Takes the viewer up to a building, or the missions' board, and back to where they stood: near to one the player has
 * clicked, for as long as it is picked, and further off, so that all of it is seen, to one that is built or torn down, until
 * it is done. Whoever goes elsewhere by hand is left where they are. Where several change at once they stay, as all are seen
 * from afar.
 */
export class Onlooker {
  private readonly camera: RoadCamera;
  private readonly standing: Standing;
  private readonly clear: () => PicturePart;
  private readonly whereabouts: Whereabouts;
  private readonly watched = new Set<string>();
  /** The building they were brought near to, how high it was then, and where that is. */
  private near: { readonly id: string; readonly top: number | null; readonly view: CampView } | null = null;
  /** How long until they go back, in seconds; null until the work is done. */
  private lingers: number | null = null;

  /** `clear`: the part of the picture that nothing is laid over now, such as the building's card. */
  constructor(camera: RoadCamera, standing: Standing, whereabouts: Whereabouts, clear: () => PicturePart) {
    this.camera = camera;
    this.standing = standing;
    this.whereabouts = whereabouts;
    this.clear = clear;
  }

  /** The player has picked a building: they come up to it, however often they ask. */
  visit(id: string): void {
    this.take(() => this.lookAt(id, this.standing.isBusy(id) ? "watched" : "visited"), id);
  }

  /** The player has done with whatever they had picked. */
  leave(): void {
    const { taken } = this.whereabouts;
    if (!taken?.visits) return;
    this.whereabouts.taken = { ...taken, visits: null };
    if (!this.isWatching) this.goBack();
  }

  /** Something is to change at a building. */
  watch(id: string): void {
    this.watched.add(id);
    this.lingers = null;
    if (this.watched.size > 1) this.take(() => this.camera.goTo(this.from), this.visited);
    else this.take(() => this.lookAt(id, "watched"), this.visited);
  }

  /** The work there is done. */
  done(id: string): void {
    this.watched.delete(id);
    if (this.watched.size === 0) this.lingers = LINGERS;
  }

  /** Whether they are still on their way to what they are to watch. */
  get isComing(): boolean {
    return this.watched.size > 0 && this.isWhereTaken && !this.camera.isThere;
  }

  /** Whether something is being watched, or has just been done. */
  get isWatching(): boolean {
    return this.watched.size > 0 || this.lingers !== null;
  }

  update(seconds: number): void {
    if (this.lingers !== null) {
      this.lingers -= seconds;
      if (this.lingers > 0) return;
      this.lingers = null;
      if (this.visited === null) this.goBack();
    }
    this.comeNear();
  }

  /** Has them near the building they visit, once nothing is left to be seen of its change; anew once it is another, as after such a change or as its model loads. */
  private comeNear(): void {
    const { visited, near } = this;
    if (visited === null || this.watched.size > 0 || !this.isWhereTaken || this.standing.isBusy(visited)) return;
    if (near?.id === visited && near.view === this.camera.bound && near.top === this.standing.topOf(visited)) return;
    this.take(() => this.lookAt(visited, "visited"), visited);
  }

  /** Whether they are where they were taken, or on their way there, and haven't gone elsewhere since. */
  private get isWhereTaken(): boolean {
    return this.whereabouts.taken?.to === this.camera.bound;
  }

  /** Where they stood before they were taken anywhere. */
  private get from(): CampView {
    return this.isWhereTaken ? (this.whereabouts.taken?.from ?? this.camera.bound) : this.camera.bound;
  }

  /** The building they have come up to; none once they have gone elsewhere. */
  get visited(): string | null {
    return this.isWhereTaken ? (this.whereabouts.taken?.visits ?? null) : null;
  }

  private take(go: () => void, visits: string | null): void {
    const { from } = this;
    go();
    this.whereabouts.taken = { from, to: this.camera.bound, visits };
  }

  private lookAt(id: string, how: keyof typeof NEAREST): void {
    // As a camp opens before what they visit, they go there once they see anything.
    if (!this.camera.hasPicture) return;
    const corners = this.standing.cornersOf(id);
    if (corners.length > 0) this.camera.watch(corners, this.clear(), NEAREST[how]);
    this.near = how === "visited" ? { id, top: this.standing.topOf(id), view: this.camera.bound } : null;
  }

  private goBack(): void {
    if (this.isWhereTaken) this.camera.goTo(this.from);
    this.whereabouts.taken = null;
  }
}
