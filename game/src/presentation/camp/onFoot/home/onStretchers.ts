import type { CampBearers } from "../../components/bearers";
import type { Components } from "../../components/components";
import type { Standing } from "../../road/ground";
import type { Homecomer } from "./comers";
import { isAtWork } from "./comers";

/** Whoever is brought home has components for as long as two carry them, or are about to. */
export class OnStretchers {
  private readonly bearers: Pick<CampBearers, "give">;
  private readonly standingOf: (comer: Homecomer) => Standing;
  private comers: readonly Homecomer[] = [];
  /** What ends it, for each of them by their id. */
  private readonly ends = new Map<string, () => void>();

  constructor(bearers: Pick<CampBearers, "give">, standingOf: (comer: Homecomer) => Standing) {
    this.bearers = bearers;
    this.standingOf = standingOf;
  }

  /** These are brought home now. */
  see(comers: readonly Homecomer[]): void {
    this.comers = comers;
    for (const [id, end] of this.ends) {
      if (this.carried(id)) continue;
      end();
      this.ends.delete(id);
    }
    for (const { brought: { id } } of comers) if (!this.ends.has(id) && this.carried(id)) this.ends.set(id, this.give(id));
  }

  private give(id: string): () => void {
    const componentsNow = () => this.componentsOf(id);
    return this.bearers.give({
      id,
      standing: () => {
        const comer = this.carried(id);
        return comer ? this.standingOf(comer) : null;
      },
      // Others may come behind them later.
      get components() {
        return componentsNow();
      },
    });
  }

  private componentsOf(id: string): Components {
    const comer = this.carried(id);
    if (!comer) return {};
    const isForTheDead = comer.place.isForTheDead;
    const isFollowed = this.comers.slice(this.comers.indexOf(comer) + 1).some(({ place }) => place.isForTheDead === isForTheDead);
    return { distractible: { carries: isForTheDead ? "the dead" : "the wounded", isFollowed } };
  }

  /** Whoever has this id and is still to be carried, or is on the way. */
  private carried(id: string): Homecomer | undefined {
    return this.comers.find((comer) => comer.brought.id === id && isAtWork(comer));
  }
}
