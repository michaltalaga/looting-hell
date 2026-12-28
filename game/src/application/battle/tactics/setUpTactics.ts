import type { Board } from "../../../domain/battle/board";
import type { BattleFighter, BattleSide } from "../../../domain/battle/battleState";
import type { GridSpace } from "../../../domain/battle/ports/gridSpace";
import type { OpeningPlan, Post } from "../../../domain/battle/ports/openingPlan";
import type { PlunderPlan } from "../../../domain/battle/ports/plunderPlan";
import type { TacticalRules } from "../../../domain/battle/ports/tacticalRules";
import type { TacticalState } from "../../../domain/battle/tacticalState";
import type { Weapon } from "../../../domain/battle/weapon";
import type { BattleObjective } from "../../../domain/contracts/battleEncounter";
import type { Stats } from "../../../domain/model/stats";
import type { RandomSource } from "../../../domain/ports/randomSource";

/** A fighter going into battle: who it is, what kind of fighter, its numbers and its weapons. */
export interface FighterToField {
  readonly id: string;
  readonly name: string;
  readonly recruitId: string;
  /** The injuries it carries for good, by id; none: it is whole. */
  readonly lastingInjuries?: readonly string[];
  readonly stats: Stats;
  readonly weapons: readonly Weapon[];
}

/** One side of a turn-based battle, and its fighters. */
export interface SideToField {
  readonly side: BattleSide;
  readonly fighters: readonly FighterToField[];
}

export interface TacticalSetup {
  readonly board: Board;
  readonly space: GridSpace;
  readonly plan: OpeningPlan;
  readonly tactics: TacticalRules;
  readonly random: RandomSource;
  /** Those who come in, who walk about freely until they are met. */
  readonly intruders: SideToField;
  /** Those who keep watch, and know nothing of them. */
  readonly guards: SideToField;
  /** What the intruders have come for; none: only to beat the others. */
  readonly objective?: BattleObjective;
  /** What else there is for them to take; none: nothing. */
  readonly plunder?: PlunderPlan;
}

/** Into the board, away from the edge the intruders come in over. */
const INWARDS = { x: 0, z: 1 };

/** A battle as it opens: the intruders at the edge they come in over, the others keeping watch in their groups. Whoever finds no room stays out. */
export function setUpTactics({ board, space, plan, tactics, random, intruders, guards, objective, plunder }: TacticalSetup): TacticalState {
  const entrance = plan.entrance(board, space, intruders.fighters.length);
  const posted = guards.fighters.values();
  const planned = plan.watches(board, space, entrance, guards.fighters.length, random);
  const watches = planned.map(({ posts, round }) => ({
    group: posts.flatMap((post) => {
      const { value } = posted.next();
      return value ? [toBattle(value, guards.side, tactics, post)] : [];
    }),
    round,
  }));
  const watching = watches.flatMap(({ group }) => group);
  const first = intruders.side.id;
  const prize = objective?.type === "bring" ? { propId: objective.propId, name: objective.name } : null;
  const lies = prize ? plan.prize(board, space, entrance, planned, random) : null;
  const wayOut = plan.wayOut(board, space, entrance);
  const [wayIn] = entrance;
  const taken = [...entrance, ...planned.flatMap(({ posts, round }) => [...posts.map(({ at }) => at), ...round]), ...(lies ? [lies] : [])];
  const finds = wayIn ? (plunder?.finds({ board, space, wayIn, watches: planned, taken, lying: [] }, random) ?? []) : [];
  return {
    battle: {
      board,
      sides: [intruders.side, guards.side],
      fighters: [
        ...entrance.flatMap((at, index) => {
          const fighter = intruders.fighters[index];
          return fighter ? [toBattle(fighter, intruders.side, tactics, { at, facing: INWARDS })] : [];
        }),
        ...watching,
      ],
      ...(prize && lies ? { prize: { ...prize, at: lies, wayOut, sideId: first, carrierId: null } } : {}),
      ...(objective?.type === "kill" && watching.some(({ id }) => id === objective.fighterId) ? { quarry: { sideId: first, fighterId: objective.fighterId, name: objective.name } } : {}),
      ...(finds.length > 0 ? { plunder: { sideId: first, wayOut, finds } } : {}),
      clock: 0,
      winner: null,
    },
    phase: "walking",
    watches: watches.map(({ group }) => group.map(({ id }) => id)),
    patrols: watches.map(({ group, round }) => ({ who: group.map(({ id }) => id), stops: round })),
    unaware: watching.map(({ id }) => id),
    hunts: {},
    round: 0,
    opener: first,
    sideToAct: first,
    activation: null,
    spent: [],
    takedowns: {},
    retreated: null,
    arms: Object.fromEntries([...intruders.fighters, ...guards.fighters].map(({ id, weapons }) => [id, weapons])),
  };
}

function toBattle({ id, name, recruitId, lastingInjuries = [], stats }: FighterToField, side: BattleSide, tactics: TacticalRules, { at, facing }: Post): BattleFighter {
  const wounds = tactics.wounds(stats);
  return { id, sideId: side.id, name, recruitId, lastingInjuries, stats, at, facing, wounds, woundsLeft: wounds, route: [], activity: "idle", blow: null };
}
