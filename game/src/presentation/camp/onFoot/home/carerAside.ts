import type { Standing } from "../../road/ground";
import type { Goings } from "../goings";
import type { Comers } from "./comers";
import type { StretcherWays } from "./stretcherWays";

/** Whoever looks after the wounded is out of the way of the stretchers until the last of them stands by the others. */
export class CarerAside {
  private readonly comers: Comers;
  private readonly ways: StretcherWays;
  private readonly goings: Goings;
  private readonly carer: () => string | null;
  /** Where they stand meanwhile; null while nobody is carried to a bed. */
  private waits: Standing | null = null;

  /** `carer`: whoever looks after the wounded here now; null for nobody. */
  constructor(comers: Comers, ways: StretcherWays, goings: Goings, carer: () => string | null) {
    this.comers = comers;
    this.ways = ways;
    this.goings = goings;
    this.carer = carer;
  }

  /** Others are brought home now: they may be in the way where they stand. */
  thinkAgain(): void {
    this.waits = null;
  }

  /** Has them go aside, or back. They are sent once, as each call has them set off again. */
  call(): void {
    const carer = this.carer();
    if (carer === null) return;
    // Whoever carries goes back to the wounded afterwards.
    const isNeededOut = this.comers.boundForBeds.length > 0 && !this.comers.isBusy(carer);
    if (isNeededOut === (this.waits !== null)) return;
    this.waits = isNeededOut ? this.goings.asideFrom(carer, this.ways.toBeds) : null;
    if (!this.comers.isBusy(carer)) this.goings.send(carer, this.waits && { ...this.waits, doing: "stand" });
  }
}
