import type { LogShelf } from "./logShelf.ts";
import type { Options } from "./options.ts";
import type { PlayedBattle } from "./playedBattle.ts";
import { readBattle } from "./playedBattle.ts";
import { report } from "./report.ts";
import { summaryOf } from "./summary.ts";
import { told } from "./told.ts";

const DAY_MS = 24 * 60 * 60 * 1000;
/** How many logs are read at the same time. */
const AT_ONCE = 8;

/** What an answer needs of the world. */
export interface Desk {
  readonly shelf: LogShelf;
  /** In milliseconds since 1970. */
  readonly now: number;
  /** Puts a log aside as it is. */
  readonly save: (name: string, log: string) => Promise<void>;
  /** Told of what can't be used, and why. */
  readonly warn: (words: string) => void;
}

/** What was asked, answered from the logs. */
export async function answer({ days, id, onlyPlayers, asJson }: Options, desk: Desk): Promise<string> {
  const battles = await readAll(await namesFor(id, days, desk), desk);
  if (id !== null) {
    const [battle] = battles;
    if (!battle || battles.length > 1) throw new Error(battle ? `${battles.length} battles' names begin with ${id}` : `There is no battle called ${id}`);
    return asJson ? JSON.stringify(battle) : [`${battle.name}: ${battle.about.mission ?? "no mission"}, ${battle.about.release ?? "release not known"}`, ...told(battle)].join("\n");
  }
  const summary = summaryOf(battles.filter(({ about }) => !(onlyPlayers && about.byAdmin)));
  return asJson ? JSON.stringify(summary) : report(summary);
}

/** The logs to read: of the last days, or all that are called so. */
async function namesFor(id: string | null, days: number, { shelf, now }: Desk): Promise<readonly string[]> {
  if (id === null) return shelf.namesAfter(new Date(now - days * DAY_MS).toISOString().replaceAll(/[-:]/g, ""));
  return (await shelf.namesAfter("")).filter((name) => name.startsWith(id));
}

async function readAll(names: readonly string[], { shelf, save, warn }: Desk): Promise<readonly PlayedBattle[]> {
  const left = names.entries();
  const battles: (PlayedBattle | null)[] = names.map(() => null);
  const reader = async () => {
    for (const [place, name] of left) {
      const log = await shelf.read(name);
      await save(name, log);
      battles[place] = usable(name, log, warn);
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, reader));
  return battles.filter((battle) => battle !== null);
}

/** Throws where it can't be told or counted. */
function tryOut(battle: PlayedBattle): void {
  told(battle);
  summaryOf([battle]);
}

/** Anybody could have sent a log, and one of an older release may tell of what the game has forgotten: such a one is left out, not the end of it all. */
function usable(name: string, log: string, warn: Desk["warn"]): PlayedBattle | null {
  try {
    const battle = readBattle(name, log);
    if (battle) tryOut(battle);
    else warn(`${name} tells of no battle`);
    return battle;
  } catch (error) {
    warn(`${name} can't be told: ${String(error)}`);
    return null;
  }
}
