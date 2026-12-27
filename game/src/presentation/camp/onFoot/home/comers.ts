import type { Bearers, Carrying } from "../carrying";
import type { Gravedigging } from "../gravedigging";
import type { Brought } from "./trips";
import { areBoundAlike } from "./trips";

/** What goes on round somebody who is brought home, one after another. */
type Doing = "waits" | "carried" | "blessed" | "buried" | "over";

/** Somebody who is brought home, by whom, and how far they have come. */
export interface Homecomer {
  readonly brought: Brought;
  readonly bearers: Bearers<string>;
  /** Where they are taken up, by how manieth of those who lie at the gate of Hell they are, and whether their bearers have been sent there yet; null for whoever is carried out of the gate. */
  readonly lies: number | null;
  readonly isSentFor: boolean;
  readonly carrying: Carrying | null;
  readonly doing: Doing;
  /** For how long they have been blessed, in seconds. */
  readonly since: number;
}

/** Whether two have still to carry somebody, or stand by them, and whether somebody is one of those two. */
export const isAtWork = ({ doing }: Homecomer): boolean => doing === "waits" || doing === "carried" || doing === "blessed";
const isBearer = ({ bearers }: Homecomer, id: string): boolean => bearers.front === id || bearers.rear === id;

/** Those who are brought home, in the order they go down the road. */
export class Comers {
  private readonly digging: Pick<Gravedigging, "isFilled">;
  private comers: readonly Homecomer[] = [];

  constructor(digging: Pick<Gravedigging, "isFilled">) {
    this.digging = digging;
  }

  get all(): readonly Homecomer[] {
    return this.comers;
  }

  add(...comers: readonly Homecomer[]): void {
    this.comers = [...this.comers, ...comers];
  }

  /** Has the one at this place in the order be as is said here. */
  replace(index: number, comer: Homecomer): void {
    if (this.comers[index] !== comer) this.comers = this.comers.with(index, comer);
  }

  /** Only these are brought home from now on. */
  keepOnly(isKept: (comer: Homecomer) => boolean): void {
    if (!this.comers.every(isKept)) this.comers = this.comers.filter(isKept);
  }

  before(index: number): readonly Homecomer[] {
    return this.comers.slice(0, index);
  }

  /** Those brought before somebody to the same kind of place: a bed or a grave. */
  boundLike({ brought }: Homecomer, index: number): readonly Homecomer[] {
    return this.before(index).filter((other) => areBoundAlike(other.brought, brought));
  }

  /** Whether somebody is where they belong: in their bed, or under the earth of their grave, whether or not that is marked. */
  isHome({ brought, doing }: Homecomer): boolean {
    return doing === "over" || (doing === "buried" && "grave" in brought && this.digging.isFilled(brought.grave));
  }

  /** Whether somebody carries now, or is about to. */
  isBusy(id: string): boolean {
    return this.comers.some((comer) => isAtWork(comer) && isBearer(comer, id));
  }

  get boundForBeds(): readonly Homecomer[] {
    return this.comers.filter(({ brought, doing }) => "bed" in brought && doing !== "over");
  }
}
