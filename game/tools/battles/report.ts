import { table } from "../../balance/report/table.ts";
import { percent, tenths } from "../../balance/report/words.ts";
import type { Outcome } from "./playedBattle.ts";
import type { BattleInShort, FighterNumbers, MissionNumbers, Summary, WeaponNumbers } from "./summary.ts";
import { clock } from "./told.ts";

/** The most battles and refusals listed; all of them are in the JSON. */
const LISTED = 25;
const OUTCOMES: Readonly<Record<Outcome, string>> = { won: "won", lost: "lost", retreated: "retreated", endedByHand: "ended by hand", brokenOff: "broken off" };
const WHOSE = (isOwn: boolean) => (isOwn ? "" : " (enemy)");

/** What was found out, to read. */
export function report({ battles, missions, fighters, weapons, refusals }: Summary): string {
  if (battles.length === 0) return "No battles.";
  const byAdmins = battles.filter(({ byAdmin }) => byAdmin).length;
  const games = new Set(battles.map(({ gameId }) => gameId)).size;
  return [
    `${battles.length} battles of ${games} games, ${byAdmins} of them fought by admins. Times are the player's, thinking included.`,
    titled("Missions, with the usual time and rounds of battles fought to an end", missionRows(missions)),
    titled("Fighters, for each battle one stood in", fighterRows(fighters)),
    titled("Weapons", weaponRows(weapons)),
    titled("Asked for in vain", refusals.slice(0, LISTED).map(({ told, times }) => [told, String(times)])),
    titled(`The latest battles; --id <name> tells one move by move`, battles.slice(0, LISTED).map(battleRow)),
  ].join("\n\n");
}

const titled = (title: string, rows: readonly (readonly string[])[]): string => `${title}\n${rows.length > 0 ? table(rows) : "  none"}`;

const missionRows = (missions: readonly MissionNumbers[]) => [
  ["", "battles", ...Object.values(OUTCOMES), "time", "rounds"],
  ...missions.map(({ mission, battles, outcomes, length, rounds }) => [mission, String(battles), ...(Object.keys(OUTCOMES) as Outcome[]).map((outcome) => String(outcomes[outcome])), clock(length), String(rounds)]),
];

const fighterRows = (fighters: readonly FighterNumbers[]) => [
  ["", "stood", "fell", "attacks", "hit", "damage", "felled", "wounds taken"],
  ...fighters.map(({ type, isOwn, stood, fell, deeds }) => [
    `${type}${WHOSE(isOwn)}`,
    String(stood),
    percent(fell / stood),
    tenths(deeds.attacks / stood),
    hitting(deeds),
    tenths(deeds.damage / stood),
    tenths(deeds.felled / stood),
    tenths(deeds.suffered / stood),
  ]),
];

const weaponRows = (weapons: readonly WeaponNumbers[]) => [
  ["", "attacks", "hit", "damage a hit"],
  ...weapons.map(({ weapon, isOwn, attacks, hits, damage }) => [`${weapon}${WHOSE(isOwn)}`, String(attacks), hitting({ attacks, hits }), hits === 0 ? "–" : tenths(damage / hits)]),
];

const hitting = ({ attacks, hits }: { readonly attacks: number; readonly hits: number }): string => (attacks === 0 ? "–" : percent(hits / attacks));

const battleRow = ({ name, mission, outcome, length, byAdmin, release }: BattleInShort): readonly string[] => [name, mission, OUTCOMES[outcome], clock(length), release ?? "", byAdmin ? "admin" : ""];
