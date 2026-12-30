import type { BattleFighter, BattleFighterId } from "../battle/battleState";
import { findBattleFighter } from "../battle/battleState";
import type { Happening } from "../battle/retold";
import { retold } from "../battle/retold";
import type { TacticalState } from "../battle/tacticalState";
import type { BattleCourse } from "../contracts/battleReport";
import type { Death } from "../model/death";

/** One of the band struck down, and all that led to it. */
export interface Fall {
  /** Who fell, as they were at that moment: where they stood, and with all they had on them. */
  readonly fighter: BattleFighter;
  /** Whoever struck them down, as they were then; null where nobody did, as in a battle ended by hand. */
  readonly by: BattleFighter | null;
  readonly battle: TacticalState;
  /** What had happened in the battle by then, in order. */
  readonly past: readonly Happening[];
}

/** A way to die in battle that is worth telling. The ruleset lists its ways, the most telling first, so one can be added, replaced or removed on its own. */
export interface WayToDie {
  readonly kind: string;
  /** What the names and numbers are called that belong to it. */
  readonly names: readonly string[];
  /** The names and numbers of a death that was of this kind; null of one that wasn't. */
  readonly told: (fall: Fall) => Death["of"] | null;
}

/** How each of these of the course's side died, as the first of the ways that fits tells it. */
export function deathsIn({ events }: BattleCourse, ids: readonly BattleFighterId[], ways: readonly WayToDie[]): ReadonlyMap<BattleFighterId, Death> {
  const past = [...retold(events)];
  const deaths = past.flatMap(({ event, before }, index): readonly (readonly [BattleFighterId, Death])[] => {
    if (event.type !== "fighterDown" || !ids.includes(event.fighterId)) return [];
    const fighter = findBattleFighter(before.battle, event.fighterId);
    const by = event.by === null ? null : (findBattleFighter(before.battle, event.by) ?? null);
    const death = fighter && firstThatFits(ways, { fighter, by, battle: before, past: past.slice(0, index) });
    return death ? [[event.fighterId, death]] : [];
  });
  return new Map(deaths);
}

function firstThatFits(ways: readonly WayToDie[], fall: Fall): Death | null {
  for (const { kind, told } of ways) {
    const of = told(fall);
    if (of) return { kind, of };
  }
  return null;
}
