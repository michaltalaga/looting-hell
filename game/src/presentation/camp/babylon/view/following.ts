import type { Vector3 } from "@babylonjs/core";
import type { CampTarget } from "../../campScene";
import type { GroundPoint } from "../../road/ground";
import type { CampStage } from "../campStage";

/** Whom the viewer goes along with: whoever is picked, when something has sent them elsewhere, such as a wound to a sickbed or a death to their grave. */
export class Following {
  /** Where everybody belonged, or lay in their grave, when last shown, by id. */
  private belonged: ReadonlyMap<string, GroundPoint> = new Map();
  /** Whom the viewer goes with to where they were sent, until the player goes elsewhere or picks another. */
  private followed: string | null = null;

  /** Everybody belongs in these places from now on. Has the viewer go to whoever is picked if that is another place, and with them. */
  belong(stage: CampStage, selected: CampTarget | null, belong: ReadonlyMap<string, GroundPoint>, places: readonly { readonly id: string; readonly ground: Vector3 }[]): void {
    const picked = selected?.kind === "fighter" || selected?.kind === "villager" ? selected.id : "";
    const [before, now] = [this.belonged.get(picked), belong.get(picked)];
    this.belonged = belong;
    if (this.followed !== picked || !now) this.leaveOff();
    if (!before || !now || (before.x === now.x && before.z === now.z)) return;
    // Nobody is made to go along with a funeral: the viewer waits for it at the grave.
    this.followed = stage.isCarried(picked) ? null : picked;
    const place = places.findLast(({ id }) => id === picked);
    if (place) stage.camera.see(place.ground);
  }

  /** Keeps the viewer with the one they go with, if that is one of these walkers. */
  goWith(stage: CampStage, walkers: CampStage["walkers"]): void {
    const place = walkers.find(({ id }) => id === this.followed);
    if (place) stage.camera.see(place.ground);
  }

  /** The player goes elsewhere. */
  leaveOff(): void {
    this.followed = null;
  }
}
