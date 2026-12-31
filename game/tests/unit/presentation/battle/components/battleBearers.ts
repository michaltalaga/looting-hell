import type { BattleComponents } from "../../../../../src/presentation/battle/components/components";
import { BattleBearers } from "../../../../../src/presentation/battle/components/components";

type Of = { readonly [Kind in keyof BattleComponents]?: BattleComponents[Kind] | readonly BattleComponents[Kind][] };

/** A battle in which these have these components, by their ids, and nobody any from a system yet. */
export function battleWith(those: Readonly<Record<string, Of>>): BattleBearers {
  const bearers = new BattleBearers();
  settle(bearers, those);
  return bearers;
}

/** From now on these are in the battle, and nobody else. */
export function settle(bearers: BattleBearers, those: Readonly<Record<string, Of>>): void {
  bearers.settle(Object.entries(those).map(([id, components]) => ({ id, components })));
}
