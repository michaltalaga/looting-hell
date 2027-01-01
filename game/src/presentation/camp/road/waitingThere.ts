import type { Component } from "../components/components";
import type { BuildingLife, Keeper } from "./gathering";
import type { Beside } from "./ground";

/** How somebody waits on a plot for what they want built there, whoever it is and whatever that is to be. */
export interface WaitingThere {
  readonly keeper: Omit<Keeper, "villager">;
  /** Where what it is to be built with is put down. */
  readonly thing: Beside;
  /** Where they have what else they were brought. */
  readonly stows: Beside;
  /** Where things are thrown down before whoever is to buy there, and does so already. */
  readonly buys: Component<"buys">;
}

/** What goes on at the plot of a building that somebody waits for, by their id; `life`: what will go on there once it stands. */
export function waitingLife({ keeper, thing, stows, buys }: WaitingThere, { id, comer, life }: { readonly id: string; readonly comer: string; readonly life: BuildingLife }): BuildingLife {
  return {
    keepers: [{ ...keeper, villager: comer }],
    components: {
      stows: [{ whose: id, beside: thing }, { whose: comer, beside: stows }],
      ...(life.components?.buys && { buys }),
    },
  };
}
