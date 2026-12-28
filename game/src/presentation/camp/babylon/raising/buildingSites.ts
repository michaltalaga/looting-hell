import type { Vector3 } from "../../../space/vector3";
import type { BuildingWorks } from "../../road/buildingWorks";
import type { Thing } from "../../road/thing";
import type { CampModels } from "../campModels";
import { WALKED_INTO } from "../thingRooms";
import { Construction } from "./construction";
import { isDrawn } from "./piecedMesh";
import type { Strike } from "./strike";

/** Told of what goes on at the camp's building sites. */
export interface SiteListener {
  /** This building is about to change. */
  begin(id: string): void;
  /** All that is to be seen of the change is there, so it is known how much room it takes. */
  ready(id: string): void;
  /** Whether the work on this building is to wait, such as for whoever is on the way to watch it. */
  waits(id: string): boolean;
  /** A piece struck the ground or the building. */
  strike(strike: Strike): void;
  /** Something moved. */
  stir(): void;
  /** This building stands as it is to be, for now or for good; `raised`: it went up, and is whole. */
  rest(id: string, raised: boolean): void;
}

/** What a plot goes through from one look to another: the model that goes up, whichever way it goes now, and the one it goes up in place of. */
interface Change {
  readonly before: string;
  readonly after: string;
  /** Whether the one is the other a level higher. */
  readonly follows: boolean;
  /** How much of it was up when it began, and is to be up in the end. */
  readonly from: number;
  readonly to: number;
}

/** One plot. */
interface Site {
  readonly at: Omit<Thing, "model">;
  works: BuildingWorks;
  /** The level at which whoever works there still finds everything in its place. */
  level: number;
  readonly change: Change | null;
  /** The change as it is shown; null until both its models are there, and once the building is whole. */
  construction: Construction | null;
  /** Whether anything there is still to be done, or its models are on their way. */
  busy: boolean;
}

/**
 * What stands on the camp's plots. What is there when first seen stands there at once; whatever changes after that is
 * built, or torn down, before the player's eyes. A building that takes long is shown as far as it has come.
 */
export class BuildingSites {
  private readonly models: CampModels;
  private readonly hear: SiteListener;
  /** What each plot looked like when the player saw it last, in this camp or in one drawn before it. */
  private readonly seen: Map<string, BuildingWorks>;
  private readonly atOnce: () => boolean;
  private readonly sites = new Map<string, Site>();

  /** `atOnce`: whether the player would rather see nothing move. */
  constructor(models: CampModels, seen: Map<string, BuildingWorks>, hear: SiteListener, atOnce: () => boolean) {
    this.models = models;
    this.seen = seen;
    this.hear = hear;
    this.atOnce = atOnce;
  }

  /** What is on a plot from now on. */
  show(id: string, works: BuildingWorks, at: Omit<Thing, "model">): void {
    const site = this.sites.get(id);
    const seen = site?.works ?? this.seen.get(id) ?? works;
    this.seen.set(id, works);
    if (site && (isSame(seen, works) || this.turnsTo(id, site, works))) return;
    site?.construction?.release();
    const change = changeFrom(this.atOnce() ? works : seen, works);
    const models = change ? [change.before, change.after] : [works.model];
    this.sites.set(id, { at, works, level: change ? Math.min(standingLevel(seen), standingLevel(works)) : standingLevel(works), change, construction: null, busy: change !== null });
    if (change && change.from !== change.to) this.hear.begin(id);
    this.clear(id, models);
    for (const model of models) this.models.place(nameOf(id, model), { ...at, model });
  }

  /** Moves everything on by so many seconds. */
  update(seconds: number): void {
    for (const [id, site] of this.sites) {
      if (!site.busy || !site.change) continue;
      if (site.construction) {
        if (this.hear.waits(id)) continue;
        site.construction.update(seconds);
      } else if (!this.begin(id, site, site.change)) continue;
      this.hear.stir();
      if (!site.construction || site.construction.rests) this.end(id, site, site.change);
    }
  }

  /** Whether anything is on its way up or down, or waits for its model to be. */
  get busy(): boolean {
    return [...this.sites.values()].some((site) => site.busy);
  }

  /** Whether all of a building stands, with nothing left to do there. */
  isWhole(id: string): boolean {
    const site = this.sites.get(id);
    return site !== undefined && !site.busy && site.works.share === 1;
  }

  /** Whether a building is on its way up or down, or waits for its model to be. */
  isBusy(id: string): boolean {
    return this.sites.get(id)?.busy ?? false;
  }

  /** The level whose work is done at a building now: while it is being built up, the one before. */
  levelOf(id: string): number {
    return this.sites.get(id)?.level ?? 0;
  }

  topOf(id: string): number | null {
    return this.models.topOf(this.shown(id));
  }

  outlineOf(id: string): readonly Vector3[] {
    return this.models.outlineOf(this.shown(id));
  }

  /** The corners of the boxes round what stands there, or stood there and will. */
  cornersOf(id: string): readonly Vector3[] {
    return this.namesOf(id).flatMap((name) => this.models.cornersOf(name));
  }

  /** The names of the models that stand there; while it changes, of what stood there and what will, so that nobody walks through what is still on its way. */
  namesOf(id: string): readonly string[] {
    const { change, works, busy } = this.sites.get(id) ?? {};
    const models = busy && change ? [change.before, change.after] : works ? [works.model] : [];
    return models.map((model) => nameOf(id, model));
  }

  /** Has what is going on go on to these works instead, if they are one end of it. */
  private turnsTo(id: string, site: Site, works: BuildingWorks): boolean {
    const { construction, change } = site;
    if (!construction || !change) return false;
    const goal = works.model === change.after ? works.share : works.model === change.before && works.share === 1 ? 0 : null;
    if (goal === null) return false;
    const rested = !site.busy;
    construction.goal = goal;
    site.works = works;
    site.level = Math.min(site.level, standingLevel(works));
    site.busy = true;
    if (rested) {
      this.hear.begin(id);
      this.hear.ready(id);
    }
    return true;
  }

  /** Has a change begin once its models are there, and says whether they are. Where one couldn't be had there is nothing to show of it. */
  private begin(id: string, site: Site, { before, after, follows, from, to }: Change): boolean {
    const [low, high] = [this.models.meshesOf(nameOf(id, before)), this.models.meshesOf(nameOf(id, after))];
    if (!low || !high) return false;
    const [one, other] = [low.find(isDrawn), high.find(isDrawn)];
    if (!one || !other) return true;
    // What a building covers and the room it takes are found once, so they are found while all of it still stands.
    for (const name of [before, after].map((model) => nameOf(id, model))) {
      this.models.outlineOf(name);
      this.models.roomOf(name, WALKED_INTO);
    }
    if (from !== to) this.hear.ready(id);
    site.construction = new Construction(one, other, follows, from, (strike) => this.hear.strike(strike));
    site.construction.goal = to;
    return true;
  }

  /** A change is over: what is no more to be seen goes, and what is left stays as it is. */
  private end(id: string, site: Site, { after }: Change): void {
    const { works, at } = site;
    const isUp = works.model === after;
    site.busy = false;
    site.level = standingLevel(works);
    if (works.share === 1 || !isUp || !site.construction) {
      site.construction?.release();
      site.construction = null;
      this.clear(id, [works.model]);
    }
    // What it was torn down to may itself be only half up, as after going back in time.
    if (works.share < 1 && !isUp) {
      this.sites.delete(id);
      this.show(id, works, at);
    }
    this.hear.rest(id, isUp && works.share === 1);
  }

  /** Takes away what stands on a plot, but for these models. */
  private clear(id: string, kept: readonly string[]): void {
    const names = new Set(kept.map((model) => nameOf(id, model)));
    this.models.keepOnly((name) => !name.startsWith(nameOf(id, "")) || names.has(name));
  }

  /** What a building is pointed at by: what goes up there, or came down last, and until that has begun what stood there. */
  private shown(id: string): string {
    const { change, construction, works, busy } = this.sites.get(id) ?? {};
    return nameOf(id, (construction ? change?.after : busy ? change?.before : works?.model) ?? "");
  }
}

const nameOf = (id: string, model: string) => `building ${id}: ${model}`;
const isSame = (one: BuildingWorks, other: BuildingWorks) => one.model === other.model && one.share === other.share;
/** A building half up serves as the one before it did. */
const standingLevel = ({ level, share }: BuildingWorks) => (share < 1 ? level - 1 : level);

/** How a plot gets from one look to another; null where what is there now simply stands. */
function changeFrom(old: BuildingWorks, now: BuildingWorks): Change | null {
  if (old.model === now.model) return old.share === 1 && now.share === 1 ? null : { before: now.over, after: now.model, follows: true, from: old.share, to: now.share };
  if (now.level > old.level) return { before: old.model, after: now.model, follows: now.over === old.model, from: 0, to: now.share };
  return { before: now.model, after: old.model, follows: old.over === now.model, from: old.share, to: 0 };
}
