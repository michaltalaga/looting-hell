import { applyTacticalEvent } from "../../domain/battle/applyTacticalEvent";
import type { BattleFighterId } from "../../domain/battle/battleState";
import { findBattleFighter } from "../../domain/battle/battleState";
import type { TacticalFact } from "../../domain/battle/tacticalEvents";
import type { TacticalState } from "../../domain/battle/tacticalState";
import type { BattleCourse } from "../../domain/contracts/battleReport";

/** What a fighter did in battle, or several together, in numbers. */
export interface Deeds {
  /** Attacks rolled: a strike is as many as its weapon has. */
  readonly attacks: number;
  readonly hits: number;
  readonly criticals: number;
  /** Wounds taken off enemies: a blow harder than its victim could bear counts only for what they had left. */
  readonly damage: number;
  /** Enemies felled. */
  readonly felled: number;
  /** Wounds taken. */
  readonly suffered: number;
  /** Hexes walked. */
  readonly walked: number;
}

export const NO_DEEDS: Deeds = { attacks: 0, hits: 0, criticals: 0, damage: 0, felled: 0, suffered: 0, walked: 0 };

/** All that these did, taken together. */
export function together(all: readonly Deeds[]): Deeds {
  return all.reduce(
    (sum, { attacks, hits, criticals, damage, felled, suffered, walked }) => ({
      attacks: sum.attacks + attacks,
      hits: sum.hits + hits,
      criticals: sum.criticals + criticals,
      damage: sum.damage + damage,
      felled: sum.felled + felled,
      suffered: sum.suffered + suffered,
      walked: sum.walked + walked,
    }),
    NO_DEEDS,
  );
}

/** What each fighter of the campaign's side did in a battle, by their id. */
export function deedsIn({ sideId, events }: BattleCourse): ReadonlyMap<BattleFighterId, Deeds> {
  const deeds = new Map<BattleFighterId, Deeds>();
  let battle: TacticalState | null = null;
  for (const event of events) {
    const before: TacticalState | null = battle;
    if (event.type === "battleOpened") battle = event.battle;
    else if (battle) battle = applyTacticalEvent(battle, event);
    if (!before) continue;
    for (const [id, done] of doneIn(event, before)) deeds.set(id, together([deeds.get(id) ?? NO_DEEDS, { ...NO_DEEDS, ...done }]));
  }
  return new Map([...deeds].filter(([id]) => battle && findBattleFighter(battle.battle, id)?.sideId === sideId));
}

/** Who did what as something happened, the battle being as it was just before. */
function doneIn(event: TacticalFact, { battle }: TacticalState): readonly (readonly [BattleFighterId, Partial<Deeds>])[] {
  switch (event.type) {
    case "walked":
      return [[event.fighterId, { walked: event.steps }]];
    case "strikeRolled":
      return [[event.attackerId, { attacks: event.attacks, hits: event.hits, criticals: event.criticals }]];
    case "struck": {
      const wounds = Math.min(event.wounds, findBattleFighter(battle, event.defenderId)?.woundsLeft ?? 0);
      return [[event.attackerId, { damage: wounds }], [event.defenderId, { suffered: wounds }]];
    }
    case "fighterDown":
      return event.by === null ? [] : [[event.by, { felled: 1 }]];
    default:
      return [];
  }
}
