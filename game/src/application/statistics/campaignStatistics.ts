import type { CampaignStep } from "../../domain/chronicle";
import { campaignWayTo } from "../../domain/chronicle";
import type { DomainEvent } from "../../domain/events";
import type { AftermathRecord } from "../../domain/model/aftermath";
import type { FundsReason } from "../../domain/model/campaign";
import type { Deeds, Falls } from "./battleDeeds";
import { deedsIn, fallsIn, NO_DEEDS, together } from "./battleDeeds";

/** One of the band's fighters, who may be dead since, and what they did in all the battles counted. */
export interface FighterStatistics {
  readonly fighterId: string;
  readonly name: string;
  readonly recruitId: string;
  readonly leadsAs?: string;
  /** Those they came to the battle with. */
  readonly lastingInjuries: readonly string[];
  readonly battles: number;
  /** Null where no battle of theirs was noted. */
  readonly deeds: Deeds | null;
}

export interface BattleStatistics {
  /** The step it was recorded in, which tells one battle from another. */
  readonly step: number;
  /** When it was told of, in milliseconds since 1970. */
  readonly at: number;
  readonly aftermath: AftermathRecord;
  /** How long it took to play; null where nobody timed it. */
  readonly seconds: number | null;
  /** Whether its blows were noted: not of a quick battle, nor of one fought before battles were. */
  readonly noted: boolean;
  /** Who fell to whom; null where its blows weren't noted. */
  readonly falls: Falls | null;
  readonly fighters: readonly FighterStatistics[];
}

/** How often things of one kind were bought, by what they are, and what they cost together. */
export interface Purchases {
  readonly times: ReadonlyMap<string, number>;
  readonly cost: number;
}

/** What a campaign comes to in numbers, worked out of all that happened in it. What was gone back from doesn't count, but for the time it took. */
export interface CampaignStatistics {
  readonly seconds: number;
  /** When time began to be counted, in milliseconds since 1970, in a game begun before it was; null where all of it was. */
  readonly timedSince: number | null;
  /** In the order they were fought. */
  readonly battles: readonly BattleStatistics[];
  /** Battles fought before anything of them was kept. */
  readonly battlesBefore: number;
  readonly fighters: readonly FighterStatistics[];
  /** Those who died and stayed dead. */
  readonly died: number;
  readonly hired: Purchases;
  readonly raised: Purchases;
  readonly healed: Purchases;
  /** What was gained and spent, by what for: spending is negative. */
  readonly funds: ReadonlyMap<FundsReason, number>;
}

export function campaignStatistics(steps: readonly CampaignStep[]): CampaignStatistics {
  const way = campaignWayTo(steps, steps.length);
  const events = way.flatMap((step) => step.events);
  const battles = way.flatMap(battleIn);
  const [opened] = events;
  const costOf = (reason: FundsReason) => sumOf(events, (event) => (event.type === "fundsSpent" && event.reason === reason ? event.amount : 0));
  return {
    seconds: steps.reduce((sum, { played = 0 }) => sum + played, 0),
    timedSince: steps[0]?.played === undefined ? (steps.find(({ played }) => played !== undefined)?.at ?? null) : null,
    battles,
    battlesBefore: opened?.type === "campaignOpened" ? opened.campaign.warband.battlesPlayed : 0,
    fighters: overall(battles),
    died: sumOf(events, ({ type }) => (type === "fighterDied" ? 1 : type === "fighterRaised" ? -1 : 0)),
    hired: { times: timesOf(events, (event) => (event.type === "fighterHired" ? event.fighter.recruitId : null)), cost: costOf("hire") },
    raised: { times: timesOf(events, (event) => (event.type === "improvementRaised" ? event.improvementId : null)), cost: costOf("raise") },
    healed: { times: timesOf(events, (event) => (event.type === "fundsSpent" && event.reason === "heal" ? event.subjectId : null)), cost: costOf("heal") },
    funds: fundsBy(events),
  };
}

function battleIn({ number, at, played, events }: CampaignStep): readonly BattleStatistics[] {
  const recorded = events.find((event) => event.type === "battleRecorded");
  if (!recorded) return [];
  const { aftermath } = recorded;
  const course = events.find((event) => event.type === "battleFought")?.course;
  const deeds = course ? deedsIn(course) : null;
  const fighters = aftermath.fighters.map(({ fighterId, name, recruitId = "", leadsAs, lastingInjuries = [] }) => ({ fighterId, name, recruitId, lastingInjuries, ...(leadsAs === undefined ? {} : { leadsAs }), battles: 1, deeds: deeds && (deeds.get(fighterId) ?? NO_DEEDS) }));
  return [{ step: number, at, aftermath, seconds: played ?? null, noted: deeds !== null, falls: course ? fallsIn(course) : null, fighters }];
}

/** Everyone who fought in any of these battles, as they were in the last of theirs, with all they did. */
function overall(battles: readonly BattleStatistics[]): readonly FighterStatistics[] {
  const fighters = new Map<string, FighterStatistics>();
  for (const fighter of battles.flatMap((battle) => battle.fighters)) {
    const before = fighters.get(fighter.fighterId);
    fighters.set(fighter.fighterId, before ? { ...fighter, battles: before.battles + fighter.battles, deeds: bothOf(before.deeds, fighter.deeds) } : fighter);
  }
  return [...fighters.values()];
}

/** What was noted of either, together. */
function bothOf(a: Deeds | null, b: Deeds | null): Deeds | null {
  return a && b ? together([a, b]) : (a ?? b);
}

function timesOf(events: readonly DomainEvent[], what: (event: DomainEvent) => string | null): ReadonlyMap<string, number> {
  const times = new Map<string, number>();
  for (const event of events) {
    const id = what(event);
    if (id !== null) times.set(id, (times.get(id) ?? 0) + 1);
  }
  return times;
}

function fundsBy(events: readonly DomainEvent[]): ReadonlyMap<FundsReason, number> {
  const funds = new Map<FundsReason, number>();
  for (const event of events) {
    if (event.type !== "fundsGained" && event.type !== "fundsSpent") continue;
    funds.set(event.reason, (funds.get(event.reason) ?? 0) + (event.type === "fundsGained" ? event.amount : -event.amount));
  }
  return funds;
}

function sumOf(events: readonly DomainEvent[], amount: (event: DomainEvent) => number): number {
  return events.reduce((sum, event) => sum + amount(event), 0);
}
