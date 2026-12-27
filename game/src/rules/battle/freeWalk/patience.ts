import type { BattleFighter, BattleFighterId } from "../../../domain/battle/battleState";
import type { Point } from "../../../domain/battle/point";
import { isOnTheWay } from "./walkers";

/** Whoever has stayed within so many metres of a spot for so many seconds, though they are on their way, gets no further. */
const NO_FURTHER = 0.5;
const FOR_SECONDS = 2;

/** Where somebody on their way was when they last got anywhere, and when that was. */
interface Halt {
  readonly at: Point;
  readonly since: number;
}

/** How long each of those on their way has got no further: in a crowd two may wait for each other to go first, and would for good. */
export class Patience {
  private halts: ReadonlyMap<BattleFighterId, Halt> = new Map();

  /** Those whose patience is at an end at this moment. Each has as much of it again afterwards. */
  endsFor(fighters: readonly BattleFighter[], clock: number): readonly BattleFighter[] {
    const before = this.halts;
    const ended = fighters.filter((fighter) => isOnTheWay(fighter) && staysAt(before.get(fighter.id), fighter) && clock - (before.get(fighter.id) as Halt).since > FOR_SECONDS);
    this.halts = new Map(
      fighters.filter(isOnTheWay).map((fighter) => {
        const halt = before.get(fighter.id);
        return [fighter.id, halt && staysAt(halt, fighter) && !ended.includes(fighter) ? halt : { at: fighter.at, since: clock }];
      }),
    );
    return ended;
  }
}

function staysAt(halt: Halt | undefined, { at }: BattleFighter): boolean {
  return halt !== undefined && Math.hypot(at.x - halt.at.x, at.z - halt.at.z) < NO_FURTHER;
}
