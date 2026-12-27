import type { Clock } from "./clock";
import type { Everybody } from "./everybody";
import type { Goer } from "./goer";
import { isMoving, isNearlyThere, isUnderWay, isYetToCome } from "./goer";
import type { Surroundings } from "./surroundings";

/** Whoever's place somebody else stands in waits so long for them to leave it, in seconds: they may be waiting for them in turn. */
const PATIENCE = 60;

/** Who goes next, and how: whether they would rather wait than brush against somebody about to leave, or only make room for whoever is to stand where they do. */
export interface Next {
  readonly goer: Goer;
  readonly how: "goes" | "may wait" | "steps aside";
}

/** Those waiting to go somewhere, who are sent one by one: in which order, and who lets whom go first. Nobody goes to a place that somebody still stands in. */
export class Line {
  private readonly everybody: Everybody;
  private readonly surroundings: Surroundings;
  private readonly clock: Clock;
  private waiting: readonly Goer[] = [];
  /** Who would brush against somebody about to leave, and so lets them go first; and who that may be. */
  private readonly letsOthersGo = new Set<string>();
  private leaving: readonly string[] = [];
  /** Since when nobody could be sent, as somebody stands in the place of each. */
  private stuckSince = Infinity;

  constructor(everybody: Everybody, surroundings: Surroundings, clock: Clock) {
    this.everybody = everybody;
    this.surroundings = surroundings;
    this.clock = clock;
  }

  /** These wait now. */
  lineUp(waiting: readonly Goer[]): void {
    this.waiting = waiting;
    const leaving = this.everybody.all.filter(({ waits, setsOff, lent }) => !waits && !lent && this.clock.now < setsOff).map(({ bound }) => bound.id);
    if (this.leaving.some((id) => !leaving.includes(id))) this.letsOthersGo.clear();
    this.leaving = leaving;
  }

  /** Whether all of them let those go first who are about to leave. */
  get isHeldUp(): boolean {
    return this.willing.length === 0 && this.leaving.length > 0;
  }

  /** From now on somebody lets those go first who are about to leave, or no longer. */
  letsGoFirst(id: string, isPolite: boolean): void {
    if (isPolite) this.letsOthersGo.add(id);
    else this.letsOthersGo.delete(id);
  }

  /** Who of them is on the move already, and can turn off to where they are bound now. Whoever still moves can't wait for a way, but goes on to where they were going until their new place and the way there are free; whoever is nearly there gets there first. */
  get turnsOff(): Goer | undefined {
    const { now } = this.clock;
    const asked = this.willing.length > 0 ? this.willing : this.waiting.filter((goer) => !isUnderWay(goer, now));
    return asked.find((goer) => isMoving(goer, now) && !isNearlyThere(goer, now) && !this.isTaken(goer));
  }

  /**
   * Who of the others is sent next: of those willing first, then of those who let others go before them. Where each stands
   * in the place of another, one steps aside; where whoever stands there doesn't leave for a long while, they go all the
   * same. Null while all wait for somebody to leave.
   */
  next(): Next | null {
    const { willing, clock: { now } } = this;
    const waiting = this.waiting.filter((goer) => !isMoving(goer, now));
    const areOthersLeaving = this.leaving.length > 0;
    const free = waiting.filter((goer) => !this.isTaken(goer));
    const next = free.find((goer) => willing.includes(goer)) ?? (areOthersLeaving ? undefined : free[0]);
    if (next || waiting.length === 0 || areOthersLeaving) this.stuckSince = Infinity;
    if (next) return { goer: next, how: willing.includes(next) && (willing.length > 1 || areOthersLeaving) ? "may wait" : "goes" };
    if (waiting.length === 0 || areOthersLeaving) return null;
    this.stuckSince = Math.min(this.stuckSince, now);
    const [longest] = waiting;
    if (longest && now - this.stuckSince > PATIENCE) return { goer: longest, how: "goes" };
    const inTurn = waiting.find((goer) => !isYetToCome(goer, now) && !this.isTaken(goer, waiting));
    return inTurn ? { goer: inTurn, how: "steps aside" } : null;
  }

  private get willing(): readonly Goer[] {
    return this.waiting.filter(({ bound }) => !this.letsOthersGo.has(bound.id));
  }

  /** Whether somebody but these still stands where this one is to be. */
  private isTaken({ bound }: Goer, but: readonly Goer[] = []): boolean {
    const isStillThere = ({ waits, setsOff, lent }: Goer) => waits || lent !== null || this.clock.now < setsOff;
    return this.everybody.all.some((other) => other.bound.id !== bound.id && !but.includes(other) && isStillThere(other) && this.surroundings.isInPlaceOf(other, bound));
  }
}
