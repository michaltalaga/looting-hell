import type { Carrying } from "../carrying";
import type { Bearers } from "../stretcher";
import type { RestingPlace } from "./restingPlace";
import type { Brought } from "./trips";

/** What goes on round somebody who is brought home, one after another: until those who carry them set off, on their way, there while those stand by, and there once they have left. */
type Doing = "waits" | "carried" | "attended" | "left" | "over";

/** Somebody who is brought home, by whom, and how far they have come. */
export interface Homecomer {
  readonly brought: Brought;
  /** Where they belong. */
  readonly place: RestingPlace;
  readonly bearers: Bearers<string>;
  /** Where they are taken up, by how manieth of those who lie at the gate of Hell they are, and whether their bearers have been sent there yet; null for whoever is carried out of the gate. */
  readonly lies: number | null;
  readonly isSentFor: boolean;
  readonly carrying: Carrying | null;
  readonly doing: Doing;
}

/** Whether their stretcher is on its way, or those who carried it still stand by it. */
export const isWithBearers = ({ doing }: Homecomer): boolean => doing === "carried" || doing === "attended";
/** Whether two have still to carry somebody, or stand by them, and whether somebody is one of those two. */
export const isAtWork = (comer: Homecomer): boolean => comer.doing === "waits" || isWithBearers(comer);
const isBearer = ({ bearers }: Homecomer, id: string): boolean => bearers.front === id || bearers.rear === id;
/** Whether somebody is where they belong: in their bed, or under the earth of their grave, whether or not that is marked. */
export const isHome = ({ place, doing }: Homecomer): boolean => doing === "over" || (doing === "left" && place.isTheirs);

/** Those who are brought home, in the order they go down the road. */
export class Comers {
  private comers: readonly Homecomer[] = [];
  private readonly changed: (comers: readonly Homecomer[]) => void;

  /** `changed`: is told of all of them whenever anything about them is another. */
  constructor(changed: (comers: readonly Homecomer[]) => void = () => undefined) {
    this.changed = changed;
  }

  get all(): readonly Homecomer[] {
    return this.comers;
  }

  add(...comers: readonly Homecomer[]): void {
    this.become([...this.comers, ...comers]);
  }

  /** Has the one at this place in the order be as is said here. */
  replace(index: number, comer: Homecomer): void {
    if (this.comers[index] !== comer) this.become(this.comers.with(index, comer));
  }

  /** Only these are brought home from now on. */
  keepOnly(isKept: (comer: Homecomer) => boolean): void {
    if (!this.comers.every(isKept)) this.become(this.comers.filter(isKept));
  }

  before(index: number): readonly Homecomer[] {
    return this.comers.slice(0, index);
  }

  /** Those brought before somebody to the same kind of place. */
  boundLike({ place }: Homecomer, index: number): readonly Homecomer[] {
    return this.before(index).filter((other) => other.place.kind === place.kind);
  }

  /** Whether somebody carries now, or is about to. */
  isBusy(id: string): boolean {
    return this.comers.some((comer) => isAtWork(comer) && isBearer(comer, id));
  }

  private become(comers: readonly Homecomer[]): void {
    this.comers = comers;
    this.changed(comers);
  }
}
