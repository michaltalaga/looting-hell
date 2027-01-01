import type { WaitingBehind } from "./barrier";
import type { BattleFighter, BattleState } from "./battleState";
import { facingTo, isStanding } from "./battleState";
import { isSameSpot } from "./point";
import type { TacticalFact } from "./tacticalEvents";
import type { TacticalState } from "./tacticalState";

type Barred = Pick<BattleState, "barrier">;

/** Who is to come out next, as what they are behind has taken enough; null while nobody is, or the last is still on their way. */
export function nextToComeOut(battle: BattleState): WaitingBehind<BattleFighter> | null {
  const { barrier, fighters } = battle;
  const [next] = barrier?.behind ?? [];
  if (!barrier || !next || barrier.holdsStill <= 0 || barrier.holds - barrier.holdsStill < next.after) return null;
  return fighters.some((fighter) => isComingOut(battle, fighter)) ? null : next;
}

/** Whether somebody is still on their way out through the door: until they are, they notice nobody, and it stands open. */
export function isComingOut({ barrier }: Barred, fighter: BattleFighter): boolean {
  const end = fighter.route.at(-1);
  return end !== undefined && isStanding(fighter) && barrier?.lastOut?.fighterId === fighter.id && isSameSpot(barrier.lastOut.at, end);
}

/** Whether somebody stands where they have just come out to: they know that somebody is there, and look all round for them. */
export function isJustOut({ barrier }: Barred, { id, at }: BattleFighter): boolean {
  return barrier?.lastOut?.fighterId === id && isSameSpot(barrier.lastOut.at, at);
}

/** The battle with this one of those behind it out, who keeps watch by themselves until they notice somebody. Nobody is surprised to see them: that door was to open. */
export function withOneOut(state: TacticalState, { fighterId, from, at }: Extract<TacticalFact, { type: "cameOut" }>): TacticalState {
  const { battle, watches, patrols = [], unaware, sighted = [] } = state;
  const { barrier } = battle;
  const out = barrier?.behind?.find(({ who }) => who.id === fighterId)?.who;
  if (!barrier || !out) return state;
  return {
    ...state,
    watches: [...watches, [fighterId]],
    patrols: [...patrols, { who: [fighterId], stops: [at] }],
    unaware: [...unaware, fighterId],
    sighted: [...sighted, fighterId],
    battle: {
      ...battle,
      fighters: [...battle.fighters, { ...out, at, facing: facingTo(from, at) }],
      barrier: { ...barrier, behind: barrier.behind?.filter(({ who }) => who !== out) ?? [], lastOut: { fighterId, at } },
    },
  };
}
