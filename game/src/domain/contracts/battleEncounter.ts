import type { BattleOpposition } from "./battleReadyRoster";

/** The fight a mission leads to, as the battle receives it: what it is called, who stands against the warband, and where. */
export interface BattleEncounter {
  readonly name: string;
  readonly opposition: BattleOpposition;
  /** The kinds of battlefield it may be fought on, by id; none listed means any. */
  readonly terrains: readonly string[];
}
