import type { BattleFighterId, SideId } from "../../../domain/battle/battleState";
import { findBattleFighter, isStanding } from "../../../domain/battle/battleState";
import { findsHome } from "../../../domain/battle/plunder";
import type { Goal } from "../../../domain/battle/ports/goal";
import type { TacticalFact } from "../../../domain/battle/tacticalEvents";
import type { TacticalState } from "../../../domain/battle/tacticalState";
import type { BattleReadyRoster } from "../../../domain/contracts/battleReadyRoster";
import type { BattleCourse, BattleReport, TakenOut } from "../../../domain/contracts/battleReport";
import type { LootTaken } from "../../../domain/model/loot";

/** The warband the roster fought, as the report names it. */
export interface Opponent {
  readonly warbandId: string;
  readonly name: string;
  readonly rating: number;
}

/** The longest course kept, about a megabyte: a battle of a hundred fighters comes to some 6,000 events. One gone on for longer still would be too large to save. */
const LONGEST_COURSE = 10_000;

/** What the report needs besides the battle: what there was to win it by, who fought on which side, the loot paid out per enemy felled (placeholder), and the report's id. */
export interface ReportFacts {
  readonly id: string;
  readonly goals: readonly Goal[];
  readonly roster: BattleReadyRoster;
  readonly sideId: SideId;
  readonly opponent: Opponent;
  readonly opponentSideId: SideId;
  /** The currency's loot id, or null when the theme has none. */
  readonly currencyId: string | null;
  readonly currencyPerTakedown: number;
}

/** The battle report a turn-based battle comes to, for the roster's side: who won, who fell, who felled whom, the loot carried off, and all that led to it. */
export function tacticalReport(state: TacticalState, facts: ReportFacts, course: readonly TacticalFact[] = []): BattleReport {
  const { goals, roster, opponent } = facts;
  const takedowns = roster.fighters.map((fighter) => ({ fighterId: fighter.id, count: state.takedowns[fighter.id] ?? 0 })).filter((entry) => entry.count > 0);
  const coins = takedowns.reduce((sum, entry) => sum + entry.count, 0) * facts.currencyPerTakedown;
  const fell = (id: BattleFighterId) => {
    const fighter = findBattleFighter(state.battle, id);
    return fighter !== undefined && !isStanding(fighter);
  };
  const takenOut = (id: BattleFighterId): TakenOut | null => {
    if (!fell(id)) return null;
    const injuryId = state.injuries?.[id];
    return { by: opponent.name, ...(injuryId === undefined ? {} : { injuryId }) };
  };
  const found = findsHome(state.battle).map(({ lootId, amount, carrierId }): LootTaken => ({ lootId, amount, ...(carrierId === null ? {} : { by: carrierId }) }));
  const { winner, prize } = state.battle;
  const objectives = goals.flatMap(({ isObjectiveMet }) => isObjectiveMet?.(state, facts.sideId) ?? []);
  return {
    id: facts.id,
    participants: [
      { warbandId: roster.warbandId, warbandName: roster.warbandName, rating: roster.rating, fighterIds: roster.fighters.map((fighter) => fighter.id) },
      { warbandId: opponent.warbandId, warbandName: opponent.name, rating: opponent.rating, fighterIds: state.battle.fighters.filter((fighter) => fighter.sideId === facts.opponentSideId).map((fighter) => fighter.id) },
    ],
    locationTag: null,
    winnerWarbandId: winner === facts.sideId ? roster.warbandId : winner === facts.opponentSideId ? opponent.warbandId : null,
    rounds: state.round,
    fighters: roster.fighters.map((fighter) => ({ warbandId: roster.warbandId, fighterId: fighter.id, takenOut: takenOut(fighter.id) })),
    actions: takedowns.map((entry) => ({ warbandId: roster.warbandId, fighterId: entry.fighterId, kind: "takedown", count: entry.count })),
    loot: [{ warbandId: roster.warbandId, items: [...(facts.currencyId && coins > 0 ? [{ lootId: facts.currencyId, amount: coins }] : []), ...found] }],
    ...(objectives.length > 0 ? { objectiveMet: objectives.includes(true) } : {}),
    ...(prize?.isHome && prize.carrierId !== null ? { broughtBy: prize.carrierId } : {}),
    abilitiesUsed: [],
    battlefieldDamage: [],
    ...(course.length > 0 && course.length <= LONGEST_COURSE ? { course: { sideId: facts.sideId, events: course } satisfies BattleCourse } : {}),
  };
}
