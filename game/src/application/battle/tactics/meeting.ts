import { applyTacticalEvents } from "../../../domain/battle/applyTacticalEvent";
import type { BattleFighter, BattleFighterId } from "../../../domain/battle/battleState";
import { facingTo, findBattleFighter, isStanding, replaceBattleFighter } from "../../../domain/battle/battleState";
import { isComingOut } from "../../../domain/battle/comingOut";
import { noticed, watchOf } from "../../../domain/battle/noticing";
import { goesByPermit } from "../../../domain/battle/permit";
import type { Point } from "../../../domain/battle/point";
import { isSameSpot } from "../../../domain/battle/point";
import type { StrikeOdds } from "../../../domain/battle/ports/tacticalRules";
import { bestStrike } from "../../../domain/battle/strikes";
import { loadingOf } from "../../../domain/battle/traits";
import type { FightCause, Place, TacticalFact } from "../../../domain/battle/tacticalEvents";
import type { TacticalState } from "../../../domain/battle/tacticalState";
import { freeEffort } from "../../../domain/battle/turnLeft";
import { asking } from "./askingForPermit";
import { striking } from "./striking";
import type { TacticalContext } from "./tacticalCommands";
import type { TacticalStep } from "./turns";

/** Somebody who has come near enough to the enemy they went for to strike, and that strike. */
interface FirstBlow {
  readonly attacker: BattleFighter;
  readonly target: BattleFighter;
  readonly odds: StrikeOdds;
}

/**
 * The fight that begins now, if the two sides have just met while one walked about freely: somebody got to the enemy they went for
 * and strikes a free blow, after which the first round begins; or one who keeps watch noticed them, and it begins at once.
 * One who goes by the band's permit asks for that first, and there is no fight; and nobody falls upon one who comes out of a door to them by surprise.
 * Everybody who walks about, guards on their rounds too, goes to a cell of their own first. Pure, as commands are: time does this, not a side.
 */
export function meeting(state: TacticalState, context: TacticalContext): TacticalStep | null {
  const cause = noticed(state, context);
  const isExpected = cause !== null && state.battle.barrier?.lastOut?.fighterId === cause.by;
  const blow = isExpected ? null : firstBlow(state, context);
  if (blow) return struckFirst(state, blow, context);
  if (cause && goesByPermit(state, cause.by)) return asking(state, cause, context);
  return cause ? met(state, cause, [{ type: "roundStarted", round: state.round + 1, sideId: context.turns.opener(state, cause) }], context) : null;
}

/** Those who have just noticed the fight and join in, if anybody has. */
export function joining(state: TacticalState, context: TacticalContext): TacticalStep | null {
  const cause = noticed(state, context);
  if (!cause) return null;
  const events: readonly TacticalFact[] = [{ type: "joinedFight", cause, aware: awareBy(state, cause.by) }];
  return { state: applyTacticalEvents(state, events), events };
}

function firstBlow(state: TacticalState, context: TacticalContext): FirstBlow | null {
  for (const [hunterId, targetId] of Object.entries(state.hunts)) {
    const [attacker, target] = [findBattleFighter(state.battle, hunterId), findBattleFighter(state.battle, targetId)];
    if (!attacker || !target || attacker.route.length > 0 || attacker.blow || !isStanding(attacker) || !isStanding(target) || isComingOut(state.battle, target)) continue;
    const plan = bestStrike(state, attacker, target, freeEffort(state.battle, attacker, context), context);
    if (plan) return { attacker, target, odds: plan.first };
  }
  return null;
}

function struckFirst(state: TacticalState, { attacker, target, odds }: FirstBlow, context: TacticalContext): TacticalStep {
  const begun = met(state, { type: "attacked", by: attacker.id, whom: target.id }, [
    { type: "activated", fighterId: attacker.id, isFree: true },
    { type: "swung", attackerId: attacker.id, defenderId: target.id, weaponId: odds.weapon.id, points: odds.points, ...(loadingOf(attacker, odds.weapon, context) > 0 && { empties: true }) },
  ], context);
  return { ...begun, state: { ...begun.state, battle: replaceBattleFighter(begun.state.battle, striking(attacker, target, odds.weapon, state, context.playback)) } };
}

/** The fight begun, with what follows at once; those who walked about are still on their way to their cells. */
function met(state: TacticalState, cause: FightCause, since: readonly TacticalFact[], { walk, playback, space }: TacticalContext): TacticalStep {
  const isOnACell = ({ at, route }: BattleFighter) => {
    const cell = space.cellAt(at);
    return route.length === 0 && cell !== null && isThere({ at }, cell);
  };
  const walking = state.battle.fighters.filter((fighter) => isStanding(fighter) && !(state.unaware.includes(fighter.id) && isOnACell(fighter)));
  // Whoever is still coming out of a door goes on to where they were bound.
  const leaving = walking.flatMap((fighter) => (isComingOut(state.battle, fighter) ? [[fighter.id, fighter.route.at(-1) as Point] as const] : []));
  const cells = new Map([...walk.cellsFor(state.battle, walking.map(({ id }) => id).filter((id) => !leaving.some(([other]) => other === id))), ...leaving]);
  const places = walking.map((fighter): Place => {
    const at = cells.get(fighter.id) ?? fighter.at;
    return { fighterId: fighter.id, at, facing: isThere(fighter, at) ? fighter.facing : facingTo(fighter.at, at) };
  });
  const guarded = cause.type === "noticed" ? cause.by : cause.whom;
  const events: readonly TacticalFact[] = [{ type: "fightBegan", cause, aware: awareBy(state, guarded), places }, ...since];
  const begun = applyTacticalEvents(state, events);
  const battle = walking.reduce((so, fighter) => {
    const at = cells.get(fighter.id);
    return at && !isThere(fighter, at) ? replaceBattleFighter(so, { ...fighter, route: [at], activity: playback.gait() }) : so;
  }, begun.battle);
  return { state: { ...begun, battle }, events };
}

/** Those of a group who are still there to be told what one of them knows; whoever goes by the band's permit joins only a fight with one who does so too. */
function awareBy(state: TacticalState, id: BattleFighterId): readonly BattleFighterId[] {
  return watchOf(state, id).filter((other) => state.unaware.includes(other) && (goesByPermit(state, id) || !goesByPermit(state, other)));
}

const isThere = ({ at }: Pick<BattleFighter, "at">, cell: BattleFighter["at"]): boolean => isSameSpot(at, cell);
