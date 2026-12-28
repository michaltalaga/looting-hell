import type { Vector3 } from "../../../space/vector3";
import type { CampTarget } from "../../campScene";
import type { GroundPoint } from "../../road/ground";
import type { CampStage } from "../campStage";

/** Where somebody is, on the ground or so many metres up, or where they lie in their grave. */
interface Place {
  readonly id: string;
  readonly ground: Vector3;
  readonly climbed?: number;
}

/** Whom the viewer goes along with: whoever is picked, when something has sent them elsewhere, such as a wound to a sickbed or a death to their grave. */
export class Following {
  /** Where everybody belonged, or lay in their grave, when last shown, by id. */
  private belonged: ReadonlyMap<string, GroundPoint> = new Map();
  /** Whom the viewer goes with to where they were sent, until the player goes elsewhere or picks another. */
  private followed: string | null = null;

  /** Everybody belongs in these places from now on. Has the viewer go to whoever is picked if that is another place, and with them. */
  belong(stage: CampStage, selected: CampTarget | null, belong: ReadonlyMap<string, GroundPoint>, places: readonly Place[]): void {
    const picked = selected?.kind === "fighter" || selected?.kind === "villager" ? selected.id : "";
    const [before, now] = [this.belonged.get(picked), belong.get(picked)];
    this.belonged = belong;
    if (this.followed !== picked || !now) this.leaveOff();
    if (!before || !now || (before.x === now.x && before.z === now.z)) return;
    // Nobody is made to go along with a funeral: the viewer waits for it at the grave.
    this.followed = stage.isCarried(picked) ? null : picked;
    this.see(stage, places.findLast(({ id }) => id === picked));
  }

  /** Has the viewer go to somebody, though they stay where they are, and with them from now on. */
  goAlong(stage: CampStage, somebody: string): void {
    this.followed = somebody;
    this.see(stage, stage.places.find(({ id }) => id === somebody));
  }

  /** Keeps the viewer with the one they go with, if that is one of these walkers. */
  goWith(stage: CampStage, walkers: CampStage["walkers"]): void {
    this.see(stage, walkers.find(({ id }) => id === this.followed));
  }

  /** The player goes elsewhere. */
  leaveOff(): void {
    this.followed = null;
  }

  private see(stage: CampStage, place: Place | undefined): void {
    if (place) stage.camera.see(place.ground, place.climbed);
  }
}
