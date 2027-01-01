import type { BarrierKind, WaitingBehind } from "../battle/barrier";
import type { PrizeKind } from "../battle/prize";
import type { Household } from "../model/battlefield";
import type { BattleOpposition } from "./battleReadyRoster";

/** What is to be broken down, and who of those who stand there, by id, are behind it and come out only as it is struck; none: nobody. */
export interface BreakingDown extends BarrierKind {
  readonly type: "break";
  readonly behind?: readonly WaitingBehind<string>[];
}

/** What a battle is about: a thing to be carried out of it, one that stands in the way to be broken down, or one of those who stand there to be killed. */
export type BattleObjective = ({ readonly type: "bring" } & PrizeKind) | BreakingDown | { readonly type: "kill"; readonly fighterId: string; readonly name: string; readonly thenOthers?: string };

/** The fight a mission leads to, as the battle receives it: what it is called, who stands against the warband, and where. */
export interface BattleEncounter {
  readonly name: string;
  /** Why things are there as they are, told as the battle opens; none: only the name is. */
  readonly premise?: string;
  /** Lost or left, it is only begun again. */
  readonly untilWon?: boolean;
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
  /** What the camp waits for that is to be had there, by the loot's id, which is among the things of those who stand there every time; none: nothing. */
  readonly wanted?: readonly string[];
  /** The houses there hold nothing to be carried off, whoever lives in them. */
  readonly emptyHouses?: boolean;
}
