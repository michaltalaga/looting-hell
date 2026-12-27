import type { Missile } from "../model/missile";
import type { Stats } from "../model/stats";

/** A weapon a fighter carries into battle: its name, and its numbers keyed by the ruleset's weapon stats. */
export interface Weapon {
  readonly id: string;
  readonly name: string;
  readonly stats: Stats;
  /** What it shoots; without it, it strikes by hand. */
  readonly shoots?: Missile;
}
