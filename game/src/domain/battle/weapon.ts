import type { Missile } from "../model/missile";
import type { Stats } from "../model/stats";
import type { Trait } from "./trait";

/** A weapon a fighter carries into battle: its name, and its numbers keyed by the ruleset's weapon stats. */
export interface Weapon {
  readonly id: string;
  readonly name: string;
  readonly stats: Stats;
  /** What it shoots; without it, it strikes by hand. */
  readonly shoots?: Missile;
  /** What it does whoever strikes with it; none: nothing but its damage. */
  readonly traits?: readonly Trait[];
}
