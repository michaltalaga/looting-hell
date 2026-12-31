import type { BattleLine } from "../../domain/battle/battleLine";
import type { BattleLog } from "../../domain/ports/battleLogs";
import { keptAlive } from "../storage/keptAlive";

/** How long lines are gathered before they are sent together. */
const SEND_EVERY_MS = 10_000;
/** After each time the site can't be reached it is left alone for twice as long, up to so many times in a row; then the log is given up. */
const MOST_FAILURES = 6;
/** What the site answers with when it doesn't take these lines, now or later; anything else may go better the next time. */
const REFUSALS: ReadonlySet<number> = new Set([400, 403, 404, 405, 409, 413]);

/** What a log needs of the page it is written on. */
export interface BattleLogSite {
  readonly fetch: (address: string, init: RequestInit) => Promise<Response>;
  readonly later: (task: () => void, ms: number) => void;
}

/**
 * A battle's log on its way to the site: its first lines at once, so that a battle broken off right away is known of too,
 * and then whatever has come since, every few seconds. Lines count as sent only once the site says so. It knows how many it
 * has and drops those that come twice, so nothing is lost or doubled where an answer is.
 */
export class CloudBattleLog implements BattleLog {
  private readonly address: string;
  private readonly site: BattleLogSite;
  private readonly onDone: () => void;
  /** The lines that the site isn't known to have. */
  private waiting: string[] = [];
  /** How many lines it is known to have, all of them before those. */
  private arrived = 0;
  private sending = 0;
  private failures = 0;
  private isDue = false;
  private state: "open" | "closed" | "givenUp" = "open";

  constructor(address: string, site: BattleLogSite, onDone: () => void) {
    this.address = address;
    this.site = site;
    this.onDone = onDone;
  }

  write(line: BattleLine): void {
    if (this.state !== "open") return;
    const isFirst = this.arrived + this.waiting.length === 0;
    this.waiting.push(`${JSON.stringify(line)}\n`);
    this.sendIn(isFirst ? 0 : SEND_EVERY_MS);
  }

  close(): void {
    if (this.state !== "open") return;
    this.state = "closed";
    if (this.sending === 0 && this.waiting.length > 0) void this.send();
    else this.goOn();
  }

  /** The page is being left. Sends all that isn't known to have arrived, even what is on its way, as that may end with the page. */
  leave(): void {
    if (this.state !== "givenUp" && this.waiting.length > 0) void this.send(true);
  }

  private sendIn(ms: number): void {
    if (this.isDue) return;
    this.isDue = true;
    this.site.later(() => {
      this.isDue = false;
      if (this.sending === 0 && this.waiting.length > 0 && this.state !== "givenUp") void this.send();
    }, ms);
  }

  private async send(isLeaving = false): Promise<void> {
    const body = this.waiting.join("");
    const upTo = this.arrived + this.waiting.length;
    this.sending += 1;
    const answer = await this.post(`${this.address}?from=${this.arrived + 1}`, body, isLeaving);
    this.sending -= 1;
    if (answer?.ok) this.noteArrived(upTo);
    else if (answer && REFUSALS.has(answer.status)) this.giveUp();
    else this.failures += 1;
    this.goOn();
  }

  /**
   * Without cookies: the site isn't told who fought it. Kept alive only as the page is left: all requests on their way
   * share the little that a browser keeps alive, and a save of the game mustn't be refused for want of it.
   */
  private post(address: string, body: string, isLeaving: boolean): Promise<Response | null> {
    return this.site.fetch(address, { method: "POST", credentials: "omit", keepalive: isLeaving && keptAlive(body), headers: { "content-type": "application/x-ndjson" }, body }).catch(() => null);
  }

  private noteArrived(upTo: number): void {
    this.failures = 0;
    this.waiting.splice(0, upTo - this.arrived);
    this.arrived = Math.max(this.arrived, upTo);
  }

  /** What there is to do after something was sent, or once no more comes. */
  private goOn(): void {
    if (this.failures > MOST_FAILURES) this.giveUp();
    if (this.state === "givenUp" || this.sending > 0) return;
    if (this.waiting.length > 0) this.sendIn(this.state === "closed" && this.failures === 0 ? 0 : SEND_EVERY_MS * 2 ** this.failures);
    else if (this.state === "closed") this.onDone();
  }

  private giveUp(): void {
    if (this.state === "givenUp") return;
    this.state = "givenUp";
    this.waiting = [];
    this.onDone();
  }
}
