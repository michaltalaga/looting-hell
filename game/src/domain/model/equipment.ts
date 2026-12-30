import type { AbilityGrant } from "./abilities";
import type { Missile, SHOOTS_NOTHING } from "./missile";
import type { Stats } from "./stats";

export interface EquipmentDefinition {
  readonly id: string;
  readonly name: string;
  /** What it does as a weapon, keyed by the ruleset's weapon stats; none for gear that isn't one. A fighter may carry several. */
  readonly weapon?: Stats;
  /** What it does as armour, keyed by the ruleset's armour stats; none for gear that protects nobody. */
  readonly armour?: Stats;
  /** What it shoots as a weapon; without it, nothing. */
  readonly shoots?: Missile | typeof SHOOTS_NOTHING;
  /** What it is heard as when it strikes, by the id of a kind of weapon the theme has sounds for. */
  readonly sound?: string;
  /** Abilities a fighter carrying this item brings into battle. */
  readonly abilities?: readonly AbilityGrant[];
}
