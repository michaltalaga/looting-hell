import type { Stats } from "../model/stats";
import type { Trait } from "./trait";
import type { Weapon } from "./weapon";

/** A fighter going into battle: who it is, what kind of fighter, its numbers, its weapons and its armour. */
export interface FighterToField {
  readonly id: string;
  readonly name: string;
  readonly recruitId: string;
  /** The injuries it carries for good, by id; none: it is whole. */
  readonly lastingInjuries?: readonly string[];
  readonly stats: Stats;
  readonly weapons: readonly Weapon[];
  /** What all the armour they wear does together; none: they wear none. */
  readonly armour?: Stats;
  /** What they have of their own in battle; none: nothing. */
  readonly traits?: readonly Trait[];
}
