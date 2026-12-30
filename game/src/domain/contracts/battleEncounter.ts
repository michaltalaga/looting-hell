import type { PrizeKind } from "../battle/prize";
import type { Household } from "../model/battlefield";
import type { BattleOpposition } from "./battleReadyRoster";

/** What a battle is about: a thing to be carried out of it, or one of those who stand there to be killed. */
export type BattleObjective = ({ readonly type: "bring" } & PrizeKind) | { readonly type: "kill"; readonly fighterId: string; readonly name: string };

/** The fight a mission leads to, as the battle receives it: what it is called, who stands against the warband, and where. */
export interface BattleEncounter {
  readonly name: string;
  readonly opposition: BattleOpposition;
  /** The kinds of battlefield it may be fought on, by id; none listed means any. */
  readonly terrains: readonly string[];
  /** How large the battlefield is, by a size's id; its kind's own size where it doesn't say. */
  readonly size?: string;
  /** What the warband goes there for, which wins the battle; none: only beating the guards does. */
  readonly objective?: BattleObjective;
  /** The prop that the first of those who stand there keep, by id: they stand before it and never leave it; none: they keep watch anywhere. */
  readonly kept?: string;
  /** Those who stand there and let the warband pass, as it has the permit they ask for, by id; none: nobody does. */
  readonly letBy?: readonly string[];
  /** What those who stand there have by them to be carried off; none: nothing. */
  readonly hoard?: Household;
}
