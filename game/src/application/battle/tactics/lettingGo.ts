import { applyTacticalEvents } from "../../../domain/battle/applyTacticalEvent";
import type { BattleFighter } from "../../../domain/battle/battleState";
import { isStanding } from "../../../domain/battle/battleState";
import { isInPassage } from "../../../domain/battle/passages";
import type { Find } from "../../../domain/battle/plunder";
import { carriedBy } from "../../../domain/battle/plunder";
import type { Point } from "../../../domain/battle/point";
import type { TacticalKnowledge } from "../../../domain/battle/ports/tacticalRules";
import { hasPrize } from "../../../domain/battle/prize";
import type { TacticalFact } from "../../../domain/battle/tacticalEvents";
import type { TacticalState } from "../../../domain/battle/tacticalState";
import { placesOfThings } from "../../../domain/battle/thingsLying";
import type { TacticalStep } from "./turns";

type Space = Pick<TacticalKnowledge, "space">;

/** So many cells round somebody are looked over for room for what they let go of. */
const ROUND_THEM = 4;

/** What follows of the fall of whoever has things on them: these lie round them, each where nothing else is, for the next to take up. */
export function dropping(state: TacticalState, _just: readonly TacticalFact[], context: Space): TacticalStep | null {
  const fallen = state.battle.fighters.filter((fighter) => !isStanding(fighter) && (hasPrize(state.battle, fighter) || carriedBy(state.battle, fighter).length > 0));
  if (fallen.length === 0) return null;
  return fallen.reduce<TacticalStep>((so, fighter) => {
    const events = lettingGoOf(so.state, fighter, carriedBy(so.state.battle, fighter), hasPrize(so.state.battle, fighter), context);
    return { state: applyTacticalEvents(so.state, events), events: [...so.events, ...events] };
  }, { state, events: [] });
}

/** A fighter lets go of these things, and of the prize where they do: each lies on a cell of its own, as near to them as there is room, and in nobody's way where that can be. */
export function lettingGoOf({ battle }: TacticalState, fighter: BattleFighter, finds: readonly Find[], ofThePrize: boolean, { space }: Space): readonly TacticalFact[] {
  // Not at the feet of one who stands either: they would have it again at once.
  const taken = [...battle.fighters.filter((other) => other !== fighter || isStanding(fighter)).map(({ at }) => at), ...placesOfThings(battle)];
  // Past people too: whoever stands in a crowd reaches out between them.
  const round = space.reachable(fighter.at, ROUND_THEM, { occupied: () => false, stopsAt: () => false }).filter(({ to }) => !taken.some((at) => space.treadsOn(to, at)));
  const free = round.map(({ to, steps }) => ({ to, far: steps + (isInPassage(battle.board, space, to) ? ROUND_THEM : 0) }));
  // In a corner with no room at all, they lie where the fighter is.
  const near = free.toSorted((one, other) => one.far - other.far).map(({ to }) => to);
  const next = (): Point => near.shift() ?? fighter.at;
  return [
    ...(ofThePrize ? [{ type: "prizeDropped", fighterId: fighter.id, at: next() } as const] : []),
    ...(finds.length > 0 ? [{ type: "findsDropped", fighterId: fighter.id, laid: finds.map(({ id }) => ({ findId: id, at: next() })) } as const] : []),
  ];
}
