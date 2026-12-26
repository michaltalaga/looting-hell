import type { BattleOpposition } from "./battleReadyRoster";

/** The fight a mission leads to, as the battle receives it: what it is called, who stands against the warband, and where. */
export interface BattleEncounter {
  readonly name: string;
  readonly opposition: BattleOpposition;
  /** The kinds of battlefield it may be fought on, by id; none listed means any. */
  readonly terrains: readonly string[];
  /** How large the battlefield is, by a size's id; its kind's own size where it doesn't say. */
  readonly size?: string;
}
