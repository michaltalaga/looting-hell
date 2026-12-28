import type { BattleFighter, BattleFighterId } from "../../../domain/battle/battleState";
import type { Point } from "../../../domain/battle/point";
import { metresBetween } from "../../../domain/battle/point";

/** Whoever has stayed within so many metres of a spot for so many seconds, though they are on their way, gets no further: also one who goes to and fro in what room those round them leave. */
const NO_FURTHER = 0.9;
const FOR_SECONDS = 2;
/** While anybody this near still gets on, in metres, the crowd is coming loose by itself. */
const IN_ONE_CROWD = 3;
/** Whoever is still about the same place after so long has had enough, whatever those round them do: they may be making room for each other again and again. */
const ABOUT_THE_SAME_PLACE = 4;
const LONG_ENOUGH = 15;

/** Where somebody on their way was when they last got anywhere, when that was, and since when they have waited for nothing that ends by itself. */
interface Halt {
  readonly at: Point;
  readonly since: number;
  readonly impatientSince: number;
}

/** How long each of those on their way has stayed within so many metres of a spot. */
class Halts {
  private readonly metres: number;
  private halts: ReadonlyMap<BattleFighterId, Halt> = new Map();

  constructor(metres: number) {
    this.metres = metres;
  }

  follow(fighters: readonly BattleFighter[], clock: number): void {
    const before = this.halts;
    this.halts = new Map(
      fighters.map(({ id, at }) => {
        const halt = before.get(id);
        return [id, halt && metresBetween(at, halt.at) < this.metres ? halt : { at, since: clock, impatientSince: clock }];
      }),
    );
  }

  /** For how many seconds they have got no further. */
  seconds({ id }: BattleFighter, clock: number): number {
    return clock - (this.halts.get(id)?.since ?? clock);
  }

  /** For how many of those seconds, up to now, they have waited for nothing that ends by itself. */
  impatientFor({ id }: BattleFighter, clock: number): number {
    return clock - (this.halts.get(id)?.impatientSince ?? clock);
  }

  /** These are as patient again as when they came here. */
  calm(fighters: readonly BattleFighter[], clock: number): void {
    const calm = new Set(fighters.map(({ id }) => id));
    this.halts = new Map([...this.halts].map(([id, halt]) => [id, calm.has(id) ? { ...halt, impatientSince: clock } : halt]));
  }
}

/** Who of those on their way has got no further for too long: in a crowd two may wait for each other to go first, and would for good. */
export class Patience {
  private readonly here = new Halts(NO_FURTHER);
  private readonly hereabouts = new Halts(ABOUT_THE_SAME_PLACE);

  /**
   * The one of these on their way whose patience is at an end at this moment; null while all have some left. They have as much of it again afterwards.
   * `waitsItsTurn`: whether somebody stands for a reason that ends by itself, as long as these get on, which costs them no patience.
   */
  endsFor(fighters: readonly BattleFighter[], clock: number, waitsItsTurn: (fighter: BattleFighter, getOn: readonly BattleFighter[]) => boolean): BattleFighter | null {
    const both = [this.here, this.hereabouts];
    for (const halts of both) halts.follow(fighters, clock);
    const getOn = fighters.filter((fighter) => this.here.seconds(fighter, clock) <= FOR_SECONDS);
    const waiting = fighters.filter((fighter) => waitsItsTurn(fighter, getOn));
    for (const halts of both) halts.calm(waiting, clock);
    const isAlone = ({ at }: BattleFighter) => !getOn.some((other) => metresBetween(other.at, at) < IN_ONE_CROWD);
    const hasHadEnough = (fighter: BattleFighter) => (this.here.impatientFor(fighter, clock) > FOR_SECONDS && isAlone(fighter)) || this.hereabouts.impatientFor(fighter, clock) > LONG_ENOUGH;
    const ended = fighters.find(hasHadEnough) ?? null;
    if (ended) { for (const halts of both) halts.calm([ended], clock); }
    return ended;
  }
}
