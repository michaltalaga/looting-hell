import type { BattleLog, BattleLogs } from "../../domain/ports/battleLogs";
import type { BattleLogSite } from "./cloudBattleLog";
import { CloudBattleLog } from "./cloudBattleLog";

/** Where the site's Worker takes battles in, each under a name of its own. */
export const BATTLES_ADDRESS = "/api/battles";

/** Keeps the logs of battles on the site's Worker, which gathers those of all players. */
export class CloudBattleLogs implements BattleLogs {
  private readonly site: BattleLogSite;
  private readonly newId: () => string;
  /** The logs of which something may still have to be sent. */
  private readonly unfinished = new Set<CloudBattleLog>();

  /** `newId`: a random one each time, so that nobody can guess where another's battle is kept. */
  constructor(site: BattleLogSite, newId: () => string) {
    this.site = site;
    this.newId = newId;
  }

  begin(startedAt: number): BattleLog {
    const log: CloudBattleLog = new CloudBattleLog(`${BATTLES_ADDRESS}/${dayAndTime(startedAt)}-${this.newId()}`, this.site, () => this.unfinished.delete(log));
    this.unfinished.add(log);
    return log;
  }

  /** The page is being left: sends what hasn't been sent, as there is no later. */
  leave(): void {
    for (const log of this.unfinished) log.leave();
  }
}

/** Such as 20261231T154500Z: names that begin so stand in the order of the battles. */
const dayAndTime = (at: number): string => `${new Date(at).toISOString().slice(0, 19).replaceAll(/[-:]/g, "")}Z`;
