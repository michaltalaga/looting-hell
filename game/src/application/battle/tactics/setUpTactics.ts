import type { Barrier, WaitingBehind } from "../../../domain/battle/barrier";
import type { Board } from "../../../domain/battle/board";
import { groundOfPiece } from "../../../domain/battle/board";
import type { BattleFighter, BattleSide, BattleState } from "../../../domain/battle/battleState";
import type { FighterToField } from "../../../domain/battle/fighterToField";
import type { GridSpace } from "../../../domain/battle/ports/gridSpace";
import type { OpeningPlan, Post } from "../../../domain/battle/ports/openingPlan";
import type { PlunderPlan } from "../../../domain/battle/ports/plunderPlan";
import type { TacticalRules } from "../../../domain/battle/ports/tacticalRules";
import type { TacticalState } from "../../../domain/battle/tacticalState";
import type { BattleObjective, BreakingDown } from "../../../domain/contracts/battleEncounter";
import type { RandomSource } from "../../../domain/ports/randomSource";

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
  /** Those of them who let the intruders pass once they have seen their permit, by id; none: nobody does. */
  readonly letBy?: readonly string[];
  /** What the intruders have come for; none: only to beat the others. */
  readonly objective?: BattleObjective;
  /** What else there is for them to take; none: nothing. */
  readonly plunder?: PlunderPlan;
}

/** Into the board, away from the edge the intruders come in over. */
const INWARDS = { x: 0, z: 1 };
/** Where somebody is who isn't on the board yet. */
const NOWHERE = { x: 0, z: 0 };

/** A battle as it opens: the intruders at the edge they come in over, the others keeping watch in their groups. Whoever finds no room stays out. */
export function setUpTactics({ board, space, plan, tactics, random, intruders, guards, letBy = [], objective, plunder }: TacticalSetup): TacticalState {
  const behind = objective?.type === "break" ? behindIt(objective, guards, tactics) : [];
  const keepingWatch = guards.fighters.filter(({ id }) => !behind.some(({ who }) => who.id === id));
  const entrance = plan.entrance(board, space, intruders.fighters.length);
  const planned = plan.watches(board, space, entrance, keepingWatch.length, random);
  const posted = postedOn(planned.flatMap(({ posts }) => posts), keepingWatch);
  const watches = planned.map(({ posts, round, stays = false }) => ({
    group: posts.flatMap((post) => {
      const guard = posted.get(post);
      return guard ? [toBattle(guard, guards.side, tactics, post)] : [];
    }),
    round,
    stays,
  })).filter(({ group }) => group.length > 0);
  const watching = watches.flatMap(({ group }) => group);
  const keeping = watches.flatMap(({ group, stays }) => (stays ? group.map(({ id }) => id) : []));
  const first = intruders.side.id;
  const sought = objective?.type === "bring" ? objective : null;
  const lies = sought && plan.prize(sought, { board, space, entrance, watches: planned }, random);
  const wayOut = plan.wayOut(board, space, entrance);
  const [wayIn] = entrance;
  const taken = [...entrance, ...planned.flatMap(({ posts, round }) => [...posts.map(({ at }) => at), ...round]), ...(lies ? [lies.at] : [])];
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
      ...(sought && lies ? { prize: { propId: sought.propId, name: sought.name, ...lies, wayOut, sideId: first, carrierId: null } } : {}),
      ...(objective?.type === "kill" && watching.some(({ id }) => id === objective.fighterId) ? { quarry: { sideId: first, fighterId: objective.fighterId, name: objective.name, ...(objective.thenOthers ? { thenOthers: objective.thenOthers } : {}) } } : {}),
      ...(objective?.type === "break" ? barredBy(board, objective, { sideId: first, behind }) : {}),
      ...(finds.length > 0 ? { plunder: { sideId: first, wayOut, finds } } : {}),
      clock: 0,
      winner: null,
    },
    phase: "walking",
    watches: watches.map(({ group }) => group.map(({ id }) => id)),
    // Whoever asks for a permit does so at the door they keep.
    patrols: watches.map(({ group, round }) => ({ who: group.map(({ id }) => id), stops: group.some(({ id }) => letBy.includes(id)) ? round.slice(0, 1) : round })),
    ...(keeping.length > 0 ? { keeping } : {}),
    ...(letBy.length > 0 ? { permit: { asking: letBy, letBy: [], shown: null } } : {}),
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

/** What stands in a side's way: all there is of it on the board, and whoever is behind the door in it; nothing where there is none. */
function barredBy(board: Board, { propId, name, holds, door }: BreakingDown, { sideId, behind }: Required<Pick<Barrier, "sideId" | "behind">>): Pick<BattleState, "barrier"> {
  const groundsOf = (drawnAs: string | undefined) => board.pieces.filter((piece) => piece.propId === drawnAs).flatMap((piece) => groundOfPiece(board, piece) ?? []);
  const grounds = [...groundsOf(propId), ...groundsOf(door?.in)];
  const [doorway] = groundsOf(door?.propId);
  if (grounds.length === 0) return {};
  return { barrier: { sideId, propId, name, holds, ...(door ? { door } : {}), grounds, holdsStill: holds, ...(doorway ? { doorway, behind } : {}) } };
}

/** Those who are behind what is to be broken down, the first to come out first. Where they are is settled as they do. */
function behindIt({ behind = [] }: BreakingDown, { side, fighters }: SideToField, tactics: TacticalRules): readonly WaitingBehind<BattleFighter>[] {
  return behind.toSorted((one, other) => one.after - other.after).flatMap(({ who, after }) => fighters.filter(({ id }) => id === who).map((fighter) => ({ who: toBattle(fighter, side, tactics, { at: NOWHERE, facing: INWARDS }), after })));
}

/** Who stands at each of these posts: at one kept for a kind of fighter the next of that kind, and at the rest whoever is left, in turn. */
function postedOn(posts: readonly Post[], fighters: readonly FighterToField[]): ReadonlyMap<Post, FighterToField> {
  const left = [...fighters];
  const kept = new Map<Post, FighterToField>();
  const give = (post: Post, fits: (fighter: FighterToField) => boolean) => {
    const index = left.findIndex(fits);
    if (index >= 0) kept.set(post, ...(left.splice(index, 1) as [FighterToField]));
  };
  for (const post of posts) if (post.keptFor) give(post, ({ recruitId }) => recruitId === post.keptFor);
  for (const post of posts) if (!kept.has(post)) give(post, () => true);
  return kept;
}

function toBattle({ id, name, recruitId, lastingInjuries = [], stats, armour, traits }: FighterToField, side: BattleSide, tactics: TacticalRules, { at, facing }: Post): BattleFighter {
  const wounds = tactics.wounds(stats);
  return { id, sideId: side.id, name, recruitId, lastingInjuries, stats, ...(armour ? { armour } : {}), ...(traits ? { traits } : {}), at, facing, wounds, woundsLeft: wounds, route: [], activity: "idle", blow: null };
}
