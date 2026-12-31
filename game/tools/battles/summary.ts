import type { Deeds } from "../../src/application/statistics/battleDeeds.ts";
import { deedsIn, NO_DEEDS, together } from "../../src/application/statistics/battleDeeds.ts";
import { describeTacticalRefusal } from "../../src/application/battle/tactics/whyNot.ts";
import type { BattleFighter } from "../../src/domain/battle/battleState.ts";
import type { TacticalFact } from "../../src/domain/battle/tacticalEvents.ts";
import type { Outcome, PlayedBattle } from "./playedBattle.ts";
import { courseOf, lengthOf, outcomeOf } from "./playedBattle.ts";

/** One battle in a line. */
export interface BattleInShort {
  readonly name: string;
  readonly startedAt: number;
  readonly gameId: string;
  readonly mission: string;
  readonly outcome: Outcome;
  readonly byAdmin: boolean;
  readonly release: string | null;
  /** How long it was played for, in milliseconds. */
  readonly length: number;
  readonly rounds: number;
}

/** How a mission went, all its battles taken together. */
export interface MissionNumbers {
  readonly mission: string;
  readonly battles: number;
  readonly outcomes: Readonly<Record<Outcome, number>>;
  /** What an ordinary one of those that came to an end took: milliseconds and rounds. */
  readonly length: number;
  readonly rounds: number;
}

/** How one type of fighter did on one side. */
export interface FighterNumbers {
  readonly type: string;
  readonly isOwn: boolean;
  /** In how many battles one stood, each of several counted. */
  readonly stood: number;
  readonly fell: number;
  readonly deeds: Deeds;
}

export interface WeaponNumbers {
  /** With the name of its trait, where that was asked for. */
  readonly weapon: string;
  readonly isOwn: boolean;
  readonly attacks: number;
  readonly hits: number;
  readonly damage: number;
}

/** Everything that is found out about many battles. */
export interface Summary {
  readonly battles: readonly BattleInShort[];
  readonly missions: readonly MissionNumbers[];
  readonly fighters: readonly FighterNumbers[];
  readonly weapons: readonly WeaponNumbers[];
  /** What players asked for in vain, the commonest first. */
  readonly refusals: readonly { readonly told: string; readonly times: number }[];
}

/** One battle with all that happened in it. */
interface Fought {
  readonly battle: PlayedBattle;
  readonly inShort: BattleInShort;
  readonly course: readonly TacticalFact[];
  readonly fighters: readonly BattleFighter[];
}

const NO_MISSION = "(no mission)";

export function summaryOf(battles: readonly PlayedBattle[]): Summary {
  const all = battles.map(foughtOut);
  return {
    battles: all.map(({ inShort }) => inShort).toSorted((a, b) => b.startedAt - a.startedAt),
    missions: grouped(all, ({ inShort }) => inShort.mission).map(([mission, those]) => missionNumbers(mission, those.map(({ inShort }) => inShort))).toSorted((a, b) => b.battles - a.battles),
    fighters: fighterNumbers(all),
    weapons: weaponNumbers(all),
    refusals: grouped(battles.flatMap(({ lines }) => lines.flatMap((line) => ("refused" in line ? [describeTacticalRefusal(line.refused)] : []))), (told) => told)
      .map(([told, those]) => ({ told, times: those.length }))
      .toSorted((a, b) => b.times - a.times),
  };
}

function foughtOut(battle: PlayedBattle): Fought {
  const { name, about } = battle;
  const course = courseOf(battle);
  const opened = course.find((event) => event.type === "battleOpened");
  const { startedAt, gameId, mission, byAdmin, release } = about;
  return {
    battle,
    course,
    fighters: opened?.battle.battle.fighters ?? [],
    inShort: { name, startedAt, gameId, mission: mission ?? NO_MISSION, byAdmin, release, outcome: outcomeOf(course, about.sideId), length: lengthOf(battle), rounds: course.filter(({ type }) => type === "roundStarted").length },
  };
}

function missionNumbers(mission: string, battles: readonly BattleInShort[]): MissionNumbers {
  const count = (outcome: Outcome) => battles.filter((battle) => battle.outcome === outcome).length;
  const ended = battles.filter(({ outcome }) => outcome !== "brokenOff" && outcome !== "endedByHand");
  return {
    mission,
    battles: battles.length,
    outcomes: { won: count("won"), lost: count("lost"), retreated: count("retreated"), endedByHand: count("endedByHand"), brokenOff: count("brokenOff") },
    length: median(ended.map(({ length }) => length)),
    rounds: median(ended.map(({ rounds }) => rounds)),
  };
}

/** Those of the players' bands first, whoever dealt the most damage a battle before the others. */
function fighterNumbers(all: readonly Fought[]): readonly FighterNumbers[] {
  const each = all.flatMap(({ battle, course, fighters }) => {
    const deeds = new Map(new Set(fighters.map(({ sideId }) => sideId)).values().flatMap((sideId) => deedsIn({ sideId, events: course })));
    const fell = new Set(course.flatMap((event) => (event.type === "fighterDown" && event.by !== null ? [event.fighterId] : [])));
    return fighters.map(({ id, sideId, recruitId }) => ({ type: recruitId, isOwn: sideId === battle.about.sideId, fell: fell.has(id), deeds: deeds.get(id) ?? NO_DEEDS }));
  });
  return grouped(each, ({ type, isOwn }) => `${isOwn} ${type}`)
    .flatMap(([, those]) => those.slice(0, 1).map(({ type, isOwn }) => ({ type, isOwn, stood: those.length, fell: those.filter(({ fell }) => fell).length, deeds: together(those.map(({ deeds }) => deeds)) })))
    .toSorted((a, b) => Number(b.isOwn) - Number(a.isOwn) || b.deeds.damage / b.stood - a.deeds.damage / a.stood);
}

function weaponNumbers(all: readonly Fought[]): readonly WeaponNumbers[] {
  const blows = all.flatMap(({ battle, course, fighters }) => {
    const own = new Set(fighters.flatMap(({ id, sideId }) => (sideId === battle.about.sideId ? [id] : [])));
    return course.flatMap((event) => (event.type === "strikeRolled" ? [{ ...event, isOwn: own.has(event.attackerId), weapon: event.traitName ? `${event.weaponName}, ${event.traitName}` : event.weaponName }] : []));
  });
  return grouped(blows, ({ weapon, isOwn }) => `${isOwn} ${weapon}`)
    .flatMap(([, those]) => those.slice(0, 1).map(({ weapon, isOwn }) => ({ weapon, isOwn, attacks: sum(those.map(({ attacks }) => attacks)), hits: sum(those.map(({ hits }) => hits)), damage: sum(those.map(({ wounds }) => wounds)) })))
    .toSorted((a, b) => Number(b.isOwn) - Number(a.isOwn) || b.attacks - a.attacks);
}

const sum = (numbers: readonly number[]): number => numbers.reduce((so, number) => so + number, 0);

/** The one in the middle; 0 for none. */
function median(numbers: readonly number[]): number {
  return numbers.toSorted((a, b) => a - b)[Math.floor(numbers.length / 2)] ?? 0;
}

const grouped = <T>(all: readonly T[], by: (one: T) => string): readonly (readonly [string, readonly T[]])[] => [...Map.groupBy(all, by)];
