import type { Speech } from "../../speech/speech";
import type { SceneBuilding } from "../campScene";
import type { CampBearers } from "../components/bearers";
import type { Goings } from "../onFoot/goings";
import { wayUp } from "../onFoot/routes";
import type { RoadPlan } from "../road/roadPlan";

/** What those who turn up need of the camp. */
interface Needs {
  readonly plan: RoadPlan;
  readonly goings: Pick<Goings, "comeIn" | "isInPlace">;
  readonly bearers: Pick<CampBearers, "with">;
  readonly speech: Pick<Speech, "say">;
  /** Whether those who come home from a battle are still at the gate, or have yet to come. */
  readonly isBandAtTheGate: () => boolean;
}

/** Somebody new, and what they say once they stand where they want something built. */
interface Newcomer {
  readonly id: string;
  readonly asks: string;
}

/** Those who turned up in the camp while the band was away: as it comes home they walk up from down the road, each to the plot of what they want built, and say there what they need for it. */
export class Newcomers {
  private readonly needs: Needs;
  private coming: readonly Newcomer[] = [];

  constructor(needs: Needs) {
    this.needs = needs;
  }

  /** The band comes home, and whoever waits at these since it set out turns up. Whoever buys what it brings is there before it. */
  come(buildings: readonly SceneBuilding[]): void {
    const { plan, goings, bearers } = this.needs;
    const buyers = new Set(bearers.with("buys").map(({ id }) => id));
    const isNew = buildings.filter(({ waiting }) => waiting?.isNew);
    this.coming = isNew.flatMap(({ waiting }) => (waiting ? [{ id: waiting.villagerId, asks: waiting.asks }] : []));
    goings.comeIn(isNew.flatMap(({ id, waiting }) => (waiting && !buyers.has(id) ? [waiting.villagerId] : [])), (nth) => wayUp(plan, nth));
  }

  /** Has whoever has come to where they wait say what they came for, once the band is there to hear it. */
  pass(): void {
    const { goings, speech, isBandAtTheGate } = this.needs;
    if (this.coming.length === 0 || isBandAtTheGate()) return;
    const there = this.coming.filter(({ id }) => goings.isInPlace(id));
    for (const { id, asks } of there) speech.say([{ by: id, words: asks }]);
    this.coming = this.coming.filter((each) => !there.includes(each));
  }

  /** They are all there at once, and it is too late to say anything. */
  end(): void {
    this.coming = [];
  }
}
