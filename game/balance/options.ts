import { parseArgs } from "node:util";
import type { Change } from "./changes/change.ts";
import { readChange } from "./changes/change.ts";
import { STYLES, styleOf, USUAL } from "./player/styles.ts";

/** In place of the id of a type of fighter: each that can be hired. */
export const EVERYBODY = "all";

/** What the simulator was asked for on the command line. */
export interface Options {
  /** The warbands to look at; none named: all. */
  readonly warbandIds: readonly string[];
  readonly changes: readonly Change[];
  readonly fights: number;
  readonly campaigns: number;
  readonly missions: number;
  readonly styleIds: readonly string[];
  /** The types of fighters to play without as well, or `EVERYBODY` for one after another. */
  readonly without: readonly string[];
  readonly seed: number;
  /** On how many threads to play; null: as many as leave the computer free for other work. */
  readonly threads: number | null;
  /** Whether all that was found out is to be printed as JSON, not as text. */
  readonly asJson: boolean;
}

export const USAGE = `Plays campaigns by the game's own rules and says how its economy does.

  npm run balance                                  every warband, as the game is
  npm run balance -- --band landsknechts           one of them
  npm run balance -- --set archer.cost=90          what if an archer cost 90; the game as it is beside it
  npm run balance -- --set "*.reward.*.max=x1.2"   everything that has such a number, 1.2 times what it is

  --band <id>        a warband, may be given several times
  --set <change>     a number of the content tried otherwise, may be given several times; writes nothing
  --campaigns <n>    campaigns in each style (default 60); more make the ranges narrower
  --missions <n>     missions in each campaign (default 30)
  --fights <n>       missions fought first to learn what each fighter is worth (default 700); 0 campaigns and more fights for fighters alone
  --styles <ids>     ways to play, of ${STYLES.map(({ id }) => id).join(", ")}, or all (default usual); the first one counts
  --without <ids>    types of fighters to play without as well, each in as many campaigns again, or ${EVERYBODY}: who is a must leaves no choice, who isn't missed and hardly ever goes is of no use
  --seed <n>         other dice (default 1)
  --threads <n>      threads to play on (default half of the computer's cores); what is found out is the same with any number
  --json             everything found out, as JSON`;

const NAMES = {
  band: { type: "string", multiple: true, default: [] as string[] },
  set: { type: "string", multiple: true, default: [] as string[] },
  campaigns: { type: "string", default: "60" },
  missions: { type: "string", default: "30" },
  fights: { type: "string", default: "700" },
  styles: { type: "string", default: USUAL.id },
  without: { type: "string", default: "" },
  seed: { type: "string", default: "1" },
  threads: { type: "string" },
  json: { type: "boolean", default: false },
  help: { type: "boolean", default: false },
} as const;

/** What was asked for, or null when it was only how to ask. */
export function readOptions(words: readonly string[]): Options | null {
  const { values } = parseArgs({ args: [...words], options: NAMES, strict: true });
  if (values.help) return null;
  const number = (name: "campaigns" | "missions" | "fights" | "seed" | "threads", least: number) => {
    const read = Number(values[name]);
    if (!Number.isInteger(read) || read < least) throw new Error(`--${name} takes a whole number of at least ${least}, not "${values[name]}"`);
    return read;
  };
  return {
    warbandIds: values.band,
    changes: values.set.map(readChange),
    campaigns: number("campaigns", 0),
    missions: number("missions", 1),
    fights: number("fights", 1),
    styleIds: values.styles === "all" ? [USUAL, ...STYLES.filter((style) => style !== USUAL)].map(({ id }) => id) : listed(values.styles).map((id) => styleOf(id).id),
    without: listed(values.without),
    seed: number("seed", 1),
    threads: values.threads === undefined ? null : number("threads", 1),
    asJson: values.json,
  };
}

const listed = (ids: string): readonly string[] => ids.split(",").map((id) => id.trim()).filter((id) => id !== "");
