import type { BattleFighter, BattleFighterId } from "../../../domain/battle/battleState";
import type { Point } from "../../../domain/battle/point";
import { metresBetween } from "../../../domain/battle/point";

/** Whoever has stayed within so many metres of a spot for so many seconds, though they are on their way, gets no further. */
const NO_FURTHER = 0.5;
const FOR_SECONDS = 2;
/** While anybody this near still gets on, in metres, the crowd is coming loose by itself. */
const IN_ONE_CROWD = 3;

/** Where somebody on their way was when they last got anywhere, and when that was. */
interface Halt {
  readonly at: Point;
  readonly since: number;
}

/** How long each of those on their way has got no further: in a crowd two may wait for each other to go first, and would for good. */
export class Patience {
  private halts: ReadonlyMap<BattleFighterId, Halt> = new Map();

  /** The one of these on their way whose patience is at an end at this moment, as nobody round them gets on either; null while all do. They have as much of it again afterwards. */
  endsFor(fighters: readonly BattleFighter[], clock: number): BattleFighter | null {
    const before = this.halts;
    const isStuck = (fighter: BattleFighter) => staysAt(before.get(fighter.id), fighter) && clock - (before.get(fighter.id) as Halt).since > FOR_SECONDS;
    const stuck = fighters.filter(isStuck);
    const getOn = fighters.filter((fighter) => !stuck.includes(fighter));
    const ended = stuck.find(({ at }) => !getOn.some((other) => metresBetween(other.at, at) < IN_ONE_CROWD)) ?? null;
    this.halts = new Map(
      fighters.map((fighter) => {
        const halt = before.get(fighter.id);
        return [fighter.id, halt && staysAt(halt, fighter) && fighter !== ended ? halt : { at: fighter.at, since: clock }];
      }),
    );
    return ended;
  }
}

function staysAt(halt: Halt | undefined, { at }: BattleFighter): boolean {
  return halt !== undefined && metresBetween(at, halt.at) < NO_FURTHER;
}
