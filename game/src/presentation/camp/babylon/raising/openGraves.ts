import type { Vector3 } from "@babylonjs/core";
import type { CampModels, Thing } from "../campModels";
import { Construction } from "./construction";
import type { Strike } from "./construction";
import { isDrawn } from "./piecedMesh";

/** A grave somebody is brought to: what was dug for them, and the mound over them with what stands at its head. */
export interface Dug {
  readonly open: Thing;
  readonly mound: Thing;
}

/** Told of what goes on at the graves. */
export interface GraveListener {
  /** Something fell on the ground, or was put up. */
  strike(strike: Strike): void;
  /** Something moved. */
  stir(): void;
  /** A grave is as it will stay. */
  filled(): void;
}

/** A grave with somebody's mound going up in place of the hole. */
interface Site extends Dug {
  /** Null until both models are there, and once it is filled. */
  construction: Construction | null;
  /** How much of the earth is to be back in it. */
  share: number;
  isFilled: boolean;
}

/** The graves that are filled in before the player's eyes, the earth and what is put at their heads piece by piece as a building goes up. */
export class OpenGraves {
  private readonly models: CampModels;
  private readonly hear: GraveListener;
  private readonly sites = new Map<number, Site>();

  constructor(models: CampModels, hear: GraveListener) {
    this.models = models;
    this.hear = hear;
  }

  /** Digs a grave, by its number: from now on it is these models that stand there. */
  dig(grave: number, dug: Dug): void {
    if (this.sites.has(grave)) return;
    this.sites.set(grave, { ...dug, construction: null, share: 0, isFilled: false });
    this.models.place(nameOf(grave, "open"), dug.open);
    this.models.place(nameOf(grave, "mound"), dug.mound);
  }

  /** How much of the earth is to be back in a grave, from 0 to 1. */
  fill(grave: number, share: number): void {
    const site = this.sites.get(grave);
    if (site) site.share = share;
  }

  /** Whether a grave is, or was, filled in here. */
  has(grave: number): boolean {
    return this.sites.has(grave);
  }

  /** The points of a grave furthest out on every side: of the hole and its heap, and of the mound once it is filled. None until its models have loaded. */
  outlineOf(grave: number): readonly Vector3[] {
    const site = this.sites.get(grave);
    return site ? this.models.outlineOf(nameOf(grave, site.isFilled ? "mound" : "open")) : [];
  }

  /** Has only these graves be here. */
  keepOnly(kept: (grave: number) => boolean): void {
    for (const grave of [...this.sites.keys()].filter((each) => !kept(each))) {
      this.sites.delete(grave);
      for (const what of ["open", "mound"] as const) this.models.remove(nameOf(grave, what));
    }
  }

  /** Moves the earth on by so many seconds. */
  update(seconds: number): void {
    for (const [grave, site] of this.sites) if (!site.isFilled) this.goOn(grave, site, seconds);
  }

  private goOn(grave: number, site: Site, seconds: number): void {
    // The mound is there from the beginning, with none of its pieces in sight.
    site.construction ??= this.begin(grave);
    const { construction } = site;
    if (!construction) return;
    construction.goal = site.share;
    if (!construction.rests) {
      construction.update(seconds);
      this.hear.stir();
    }
    if (!construction.rests || site.share < 1) return;
    construction.release();
    site.construction = null;
    site.isFilled = true;
    this.models.remove(nameOf(grave, "open"));
    this.hear.filled();
  }

  private begin(grave: number): Construction | null {
    const [open, mound] = (["open", "mound"] as const).map((what) => this.models.meshesOf(nameOf(grave, what))?.find(isDrawn));
    if (!open || !mound) return null;
    // Measured while they are whole: the pieces move from now on.
    for (const what of ["open", "mound"] as const) this.models.outlineOf(nameOf(grave, what));
    return new Construction(open, mound, false, 0, (strike) => this.hear.strike(strike));
  }
}

const nameOf = (grave: number, what: "open" | "mound") => `grave ${grave} ${what}`;
