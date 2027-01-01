import type { StowedModel } from "../../../application/view/stowedModel";
import type { CampBearers } from "../components/bearers";
import type { Lies } from "../onFoot/home/settingDownThere";
import type { CampLook } from "../road/campLook";
import { groundUnderfoot } from "../road/roadLand";
import type { RoadPlan } from "../road/roadPlan";
import { SUNK } from "../road/thing";
import type { CampModels } from "./campModels";

/** What of all that stands in the camp somebody has put away, by the names it is put down under. */
const STOWED = /^stowed /;

/** What it takes to know where things are put away, and to have them there. */
interface Needs {
  readonly models: CampModels;
  readonly plan: RoadPlan;
  readonly look: Pick<CampLook, "sceneryModel">;
  readonly bearers: Pick<CampBearers, "with">;
}

/** A thing in its place, by the name it is put down under. */
interface InPlace {
  readonly name: string;
  readonly ownerId: string;
  readonly model: string;
  readonly at: Lies;
}

/**
 * What those who live in a camp were brought out of Hell, each thing where its owner puts such things away (`stows`), or on
 * the plot of what is to be built with it: in the places that are theirs, filled in the order it came. What there is no place for, or none any more, isn't seen.
 */
export class Stowed {
  private readonly needs: Needs;
  private inPlace: readonly InPlace[] = [];
  /** Those who have more than they have places for, by their ids: the last thing they were given has none. */
  private lack: ReadonlySet<string> = new Set();
  /** Whose last thing is still on its way to its place, by their ids. */
  private expecting: readonly string[] = [];

  constructor(needs: Needs) {
    this.needs = needs;
  }

  /** These things are theirs from now on. */
  settle(things: readonly StowedModel[]): void {
    const { bearers, look, plan } = this.needs;
    const places = Map.groupBy(bearers.with("stows"), ({ says }) => says.whose);
    const owners = [...Map.groupBy(things, ({ ownerId }) => ownerId)];
    this.lack = new Set(owners.filter(([ownerId, theirs]) => theirs.length > (places.get(ownerId)?.length ?? 0)).map(([ownerId]) => ownerId));
    this.inPlace = owners.flatMap(([ownerId, theirs]) => theirs.flatMap(({ propId }, nth) => {
      const at = places.get(ownerId)?.[nth]?.at;
      return at ? [{ name: `stowed ${ownerId} ${nth}`, ownerId, model: look.sceneryModel(`props/${propId}`), at: { ...at, height: groundUnderfoot(plan, at) - SUNK } }] : [];
    }));
    this.put();
  }

  /** Has the last thing that each of these was given not be seen in its place, as it is still brought there; all others are there. */
  keepOut(ownerIds: readonly string[]): void {
    if (ownerIds.length === this.expecting.length && ownerIds.every((id) => this.expecting.includes(id))) return;
    this.expecting = ownerIds;
    this.put();
  }

  /** Where somebody is to set down the last thing they were given; null where they have no place for it. */
  placeOf(ownerId: string): Lies | null {
    return this.lastOf(ownerId)?.at ?? null;
  }

  /** The names of all that is to be seen now: everybody goes round it. */
  get names(): readonly string[] {
    return this.inPlace.map(({ name }) => name).filter((name) => this.needs.models.isShown(name));
  }

  /** The last thing somebody was given, if there is a place for it. */
  private lastOf(ownerId: string): InPlace | null {
    return this.lack.has(ownerId) ? null : this.inPlace.findLast((thing) => thing.ownerId === ownerId) ?? null;
  }

  private put(): void {
    const { inPlace, needs: { models } } = this;
    const outside = this.expecting.map((ownerId) => this.lastOf(ownerId)?.name);
    for (const { name, model, at: { height, ...at } } of inPlace) {
      models.place(name, { ...at, model, height: height + SUNK });
      // One on its way is ready there already, so that it can be seen from the very moment it is let go of.
      models.show(name, !outside.includes(name));
    }
    models.keepOnly((name) => !STOWED.test(name) || inPlace.some((thing) => thing.name === name));
  }
}
