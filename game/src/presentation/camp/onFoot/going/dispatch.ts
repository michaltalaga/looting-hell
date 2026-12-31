import type { Steps } from "../../../figures/bitByBit";
import type { Clock } from "./clock";
import type { Departures, SentOff } from "./departures";
import type { Errands } from "./errands";
import type { Everybody } from "./everybody";
import type { Goer } from "./goer";
import { isSameErrand, isUnderWay, WALKS_ON } from "./goer";
import type { Line } from "./line";

/** Somebody who is being sent off, and the looking for their way. */
interface Sending {
  readonly goer: Goer;
  readonly steps: Steps<SentOff>;
  /** Where they walk already: when they turn off to the new way, so that it must be found before. */
  readonly by: number | null;
}

/** Sends those off who wait, one at a time and a little in each picture, as working out a walk takes a while: seconds, for some. So the looking for a way for whoever goes at leisure is left as soon as somebody else could go. */
export class Dispatch {
  private readonly everybody: Everybody;
  private readonly errands: Errands;
  private readonly line: Line;
  private readonly departures: Departures;
  private readonly clock: Clock;
  private sending: Sending | null = null;

  constructor(everybody: Everybody, errands: Errands, line: Line, departures: Departures, clock: Clock) {
    this.everybody = everybody;
    this.errands = errands;
    this.line = line;
    this.departures = departures;
    this.clock = clock;
  }

  /** Goes on with it: these wait now, with all their moves at hand. */
  goOn(waiting: readonly Goer[]): void {
    this.line.lineUp(waiting);
    if (this.line.isHeldUp) return;
    const { turnsOff } = this.line;
    if (turnsOff && !isUnderWay(turnsOff, this.clock.now)) this.callBack(turnsOff);
    else if (turnsOff && (this.sending?.by ?? null) === null) this.sending = { goer: turnsOff, steps: this.departures.send(turnsOff, false), by: this.clock.now + WALKS_ON };
    if (this.sending?.by === null && this.line.isHoldingUp(this.sending.goer)) this.sending = null;
    this.sending ??= this.sendingNext();
    this.lookForWay();
  }

  /** Has somebody who has yet to set off for another place think no more of that: they stay where they are, on their feet if they are getting up already. */
  private callBack(goer: Goer): void {
    const { now } = this.clock;
    goer.performer.from(now < goer.rises ? now : goer.setsOff);
    this.everybody.put({ ...goer, rises: -Infinity, setsOff: -Infinity, arrives: -Infinity });
  }

  private sendingNext(): Sending | null {
    const next = this.line.next();
    if (!next) return null;
    const { goer, how } = next;
    const steps = how === "steps aside" ? this.departures.stepAside(goer) : this.departures.send(goer, how === "may wait");
    return steps && { goer, steps, by: null };
  }

  /** Goes on looking for a way for whoever is sent off now: only so many are tried in one go, or the picture would stand still meanwhile. */
  private lookForWay(): void {
    if (!this.sending) return;
    const { goer, steps, by } = this.sending;
    // Whoever is bound elsewhere by now, or lent out, or gone, is thought of anew, and so is whoever has walked on past where their new way was to begin.
    if (!isSameErrand(goer, this.everybody.get(goer.bound.id)) || (by !== null && by < this.clock.now)) {
      this.sending = null;
      return;
    }
    for (let { tries } = this.clock; tries > 0 || this.clock.isDue(by); tries -= 1) {
      const { done, value: sent } = steps.next();
      if (!done) continue;
      this.sending = null;
      this.has(goer, sent);
      return;
    }
  }

  /** Somebody goes so, or doesn't yet. */
  private has({ bound: { id } }: Goer, sent: SentOff): void {
    if (sent === "again") return;
    this.line.letsGoFirst(id, sent === null);
    if (!sent) return;
    this.departures.letPass();
    this.everybody.put(sent);
    this.errands.foundPlace(sent.bound);
  }
}
