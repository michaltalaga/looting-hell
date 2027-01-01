import type { StateEvent } from "./events";
import { lacking } from "./model/abilities";
import type { CampaignState, FundsReason } from "./model/campaign";
import { addLedgerEntry, openLedger } from "./model/campaign";
import { drolleriesThere, switchedOff, switchedOn, turnedUp } from "./model/drollery";
import { isMissionDone } from "./model/aftermath";
import type { Fighter } from "./model/fighter";
import { READY } from "./model/fighter";
import type { CampGrowth } from "./model/growth";
import type { HomeState } from "./model/home";
import { withLevel, without as withoutImprovement, withWork } from "./model/home";
import type { Stats } from "./model/stats";
import { died, fought, havingDone, joinedBy, notHavingDone, raised, stashed, unstashed } from "./model/warband";

/** The campaign once something has happened in it. It asks no rules and rolls no dice: the event holds what came of them. */
export function applyEvent(state: CampaignState, event: StateEvent): CampaignState {
  switch (event.type) {
    case "campaignOpened":
      return event.campaign;
    case "fundsGained":
      return withFunds(state, event.amount, event.reason, event.subjectId);
    case "fundsSpent":
      return withFunds(state, -event.amount, event.reason, event.subjectId);
    case "lootKept":
      return { ...state, warband: stashed(state.warband, event) };
    case "lootLost":
      return { ...state, warband: unstashed(state.warband, event) };
    case "missionDone":
      return { ...state, warband: havingDone(state.warband, event.missionId) };
    case "missionUndone":
      return { ...state, warband: notHavingDone(state.warband, event.missionId) };
    case "wayOpened":
      return { ...state, warband: { ...state.warband, waysOpened: [...(state.warband.waysOpened ?? []), event.levelId] } };
    case "wayShut":
      return { ...state, warband: { ...state.warband, waysOpened: without(state.warband.waysOpened ?? [], event.levelId) } };
    case "drolleriesTurnedUp":
      return { ...state, drolleries: turnedUp(drolleriesThere(state.drolleries), event.drolleryIds, state.warband.battlesPlayed) };
    case "drollerySwitchedOn":
      return { ...state, drolleries: switchedOn(drolleriesThere(state.drolleries), event.drolleryId) };
    case "drollerySwitchedOff":
      return { ...state, drolleries: switchedOff(drolleriesThere(state.drolleries), event.drolleryId) };
    case "fighterHired":
      return { ...state, warband: joinedBy(state.warband, event.fighter) };
    case "fighterHealed":
      return withFighter(state, event.fighterId, (fighter) => ({ ...fighter, condition: READY }));
    case "fighterMended":
      return withFighter(state, event.fighterId, (fighter) => mended(fighter, event.missions));
    case "fighterWounded":
      return withFighter(state, event.fighterId, (fighter) => ({ ...fighter, condition: { kind: "recovering", injuryId: event.injuryId, battlesToMiss: event.battlesToMiss } }));
    case "fighterScarred":
      return withFighter(state, event.fighterId, (fighter) => ({ ...withStat(fighter, event.statId, event.amount), lastingInjuries: [...fighter.lastingInjuries, event.injuryId] }));
    case "fighterUnscarred":
      return withFighter(state, event.fighterId, (fighter) => ({ ...withStat(fighter, event.statId, event.amount), lastingInjuries: without(fighter.lastingInjuries, event.injuryId) }));
    case "fighterDied":
      return { ...state, warband: died(state.warband, event.fighterId), musterSelection: state.musterSelection.filter((id) => id !== event.fighterId) };
    case "fighterRaised":
      return { ...state, warband: raised(state.warband, event.fighterId) };
    case "fighterSwapped":
      return withFighter(state, event.fighterId, (fighter) => ({ ...fighter, swappedFor: event.foe }));
    case "fighterFetched":
      return withFighter(state, event.fighterId, ({ swappedFor: _gone, ...fighter }) => fighter);
    case "experienceGained":
      return withFighter(state, event.fighterId, (fighter) => ({ ...fighter, experience: fighter.experience + event.amount }));
    case "levelGained":
      return withFighter(state, event.fighterId, (fighter) => ({ ...withStat(fighter, event.statId, event.amount), advances: fighter.advances + 1 }));
    case "leaderSucceeded":
      return withFighter(state, event.newLeaderId, (fighter) => ({ ...fighter, leadsAs: event.leadsAs, abilities: [...fighter.abilities, ...event.abilities] }));
    case "leaderSteppedDown":
      return withFighter(state, event.fighterId, ({ leadsAs: _noMore, ...fighter }) => ({ ...fighter, abilities: lacking(event.abilities, fighter.abilities) }));
    case "wagesOwed":
      return withFighter(state, event.fighterId, ({ owed: _before, ...fighter }) => (event.amount > 0 ? { ...fighter, owed: event.amount } : fighter));
    case "fighterUpdated":
      return updated(state, event);
    case "improvementRaised":
      return withHome(state, (home) => withWork(withLevel(home, event.improvementId, event.level), event.improvementId, event.missionsToBuild));
    case "improvementLowered":
      return withHome(state, (home) => withWork(withLevel(home, event.improvementId, event.level), event.improvementId, 0));
    case "improvementRemoved":
      return withHome(state, (home) => withoutImprovement(home, event.improvementId));
    case "improvementBuilt":
      return withHome(state, (home) => withWork(home, event.improvementId, event.missionsLeft));
    case "improvementFinished":
      return withHome(state, (home) => withWork(home, event.improvementId, 0));
    case "newcomerArrived":
      return withHome(state, (home) => grown(home, (growth) => ({ ...growth, here: [...growth.here, event.improvementId], lastCame: state.warband.battlesPlayed })));
    case "campMoved":
      return withHome(state, (home) => grown(home, (growth) => ({ ...growth, site: event.site, ...(event.leftAtGate ? { leftAtGate: event.leftAtGate } : {}) })));
    case "growthSet":
      return withHome(state, ({ growth: _before, ...home }) => (event.growth ? { ...home, growth: event.growth } : home));
    case "missionChosen":
      return { ...state, missionId: event.missionId };
    case "musterChanged":
      return { ...state, musterSelection: event.selection };
    case "battleRecorded":
      return {
        ...state,
        warband: fought(state.warband, {
          missionId: event.aftermath.missionId ?? null,
          fallen: new Map(event.aftermath.fighters.filter((fighter) => fighter.died).map(({ fighterId, death }) => [fighterId, death])),
          isDone: isMissionDone(event.aftermath),
        }),
        lastAftermath: event.aftermath,
        battlesSinceUpkeep: state.battlesSinceUpkeep + (event.aftermath.unpaid ? 0 : 1),
      };
    case "ledgerOpened":
      return { ...state, ledger: openLedger(state.funds), battlesSinceUpkeep: 0 };
    case "phaseChanged":
      return { ...state, phase: event.phase };
    case "battleJoined":
    case "battleFought":
    case "momentKept":
      return state;
  }
}

/** The campaign once all of these have happened in it, in order. */
export function applyEvents(state: CampaignState, events: readonly StateEvent[]): CampaignState {
  return events.reduce(applyEvent, state);
}

function withFunds(state: CampaignState, amount: number, kind: FundsReason, subjectId: string | null): CampaignState {
  return { ...state, funds: state.funds + amount, ledger: addLedgerEntry(state.ledger, { kind, subjectId, amount }) };
}

function withFighter(state: CampaignState, fighterId: string, change: (fighter: Fighter) => Fighter): CampaignState {
  return { ...state, warband: { ...state.warband, fighters: state.warband.fighters.map((fighter) => (fighter.id === fighterId ? change(fighter) : fighter)) } };
}

/** The dead are brought up to date too, as their graves tell of them and they may be brought back. */
function updated(state: CampaignState, { fighterId, stats, gains, equipment, abilities, advances, grownBy }: Extract<StateEvent, { type: "fighterUpdated" }>): CampaignState {
  const change = <Whoever extends Fighter>(fighter: Whoever): Whoever => fighter.id === fighterId ? { ...fighter, stats, gains, equipment, abilities, ...(advances === undefined ? {} : { advances }), ...(grownBy === undefined ? {} : { grownBy }) } : fighter;
  const { fighters, dead } = state.warband;
  return { ...state, warband: { ...state.warband, fighters: fighters.map(change), ...(dead ? { dead: dead.map(change) } : {}) } };
}

function withHome(state: CampaignState, change: (home: HomeState) => HomeState): CampaignState {
  return { ...state, home: change(state.home) };
}

/** A camp that stands whole has nothing left to grow. */
const grown = (home: HomeState, change: (growth: CampGrowth) => CampGrowth): HomeState => (home.growth ? { ...home, growth: change(home.growth) } : home);

/** One of the fighter's numbers changed for good, by something that befell them and not their type. */
function withStat(fighter: Fighter, statId: string, amount: number): Fighter {
  return { ...fighter, stats: added(fighter.stats, statId, amount), ...(fighter.gains ? { gains: added(fighter.gains, statId, amount) } : {}) };
}

/** The list with one fewer of these: a wound may be had twice. */
function without(ids: readonly string[], id: string): readonly string[] {
  const at = ids.indexOf(id);
  return at === -1 ? ids : ids.toSpliced(at, 1);
}

function added(stats: Stats, statId: string, amount: number): Stats {
  return { ...stats, [statId]: (stats[statId] ?? 0) + amount };
}

function mended(fighter: Fighter, missions: number): Fighter {
  if (fighter.condition.kind !== "recovering") return fighter;
  const battlesToMiss = fighter.condition.battlesToMiss - missions;
  return { ...fighter, condition: battlesToMiss > 0 ? { ...fighter.condition, battlesToMiss } : READY };
}
