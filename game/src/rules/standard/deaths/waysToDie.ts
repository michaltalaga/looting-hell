import type { WayToDie } from "../../../domain/rules/deaths";
import { byAFoe, byNobody, felledMany, missedAll, oneBlow, onlyAScratch, wasWinning } from "./blows";
import { handsFull, wentBackForIt, withThePrize } from "./greed";
import { openedTheDoor, startedIt, surrounded, wasNoticed, wasTheLast, wentAhead } from "./nerve";

/** The ways to die in battle, the most telling first: the first that fits a death is what is told of it, and the last one always does. */
export const WAYS_TO_DIE: readonly WayToDie[] = [
  withThePrize,
  handsFull,
  wentBackForIt,
  openedTheDoor,
  felledMany,
  surrounded,
  startedIt,
  wasWinning,
  missedAll,
  wasNoticed,
  wasTheLast,
  wentAhead,
  oneBlow,
  onlyAScratch,
  byAFoe,
  byNobody,
];
