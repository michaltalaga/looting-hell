import { parseArgs } from "node:util";

/** What was asked for on the command line. */
export interface Options {
  /** How many days back to look. */
  readonly days: number;
  /** The one battle to tell move by move, by its log's name; null: all of them, in numbers. */
  readonly id: string | null;
  /** Whether battles that admins fought are left out. */
  readonly onlyPlayers: boolean;
  /** A folder to put the logs in as they are. */
  readonly save: string | null;
  /** A folder to read them from, in place of the game's own. */
  readonly folder: string | null;
  readonly asJson: boolean;
}

export const USAGE = `Says how the battles that players fought went, from the logs that the live game writes of them.

  npm run battles                          those of the last 30 days, in numbers
  npm run battles -- --id 20261231T1545…   one of them, move by move (its name, or how that begins)

  --days <n>         how many days back to look (default 30)
  --players          leaves out what admins fought
  --save <folder>    puts the logs there as well, a line of JSON for each thing that happened
  --folder <folder>  reads them from there, not from the live game
  --json             everything found out, as JSON

It needs CLOUDFLARE_API_TOKEN: any value in a cloud session, where the real one is added on the way.`;

const NAMES = {
  days: { type: "string", default: "30" },
  id: { type: "string" },
  players: { type: "boolean", default: false },
  save: { type: "string" },
  folder: { type: "string" },
  json: { type: "boolean", default: false },
  help: { type: "boolean", default: false },
} as const;

/** What was asked for, or null when it was only how to ask. */
export function readOptions(words: readonly string[]): Options | null {
  const { values } = parseArgs({ args: [...words], options: NAMES, strict: true });
  if (values.help) return null;
  const days = Number(values.days);
  if (!(days > 0)) throw new Error(`--days takes a number above 0, not "${values.days}"`);
  return { days, id: values.id ?? null, onlyPlayers: values.players, save: values.save ?? null, folder: values.folder ?? null, asJson: values.json };
}
