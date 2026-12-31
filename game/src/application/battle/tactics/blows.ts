import { askingsOf } from "../../../domain/battle/askings";
import type { BattleFighter } from "../../../domain/battle/battleState";
import { findBattleFighter, isStanding } from "../../../domain/battle/battleState";
import { calling } from "../../../domain/battle/blow";
import { bestStrike, whyNoBlow } from "../../../domain/battle/strikes";
import type { TacticalCommand } from "../../../domain/battle/tacticalCommand";
import { hasAskedFor } from "../../../domain/battle/tacticalState";
import type { TacticalState } from "../../../domain/battle/tacticalState";
import { toLoad } from "../../../domain/battle/toLoad";
import { loadingOf } from "../../../domain/battle/traits";
import { turnLeft } from "../../../domain/battle/turnLeft";
import type { TacticalOutcome } from "./commandOutcome";
import { accepted, refused, underWay } from "./commandOutcome";
import { actingFighter, walkingProblem } from "./mayAct";
import { striking } from "./striking";
import type { TacticalContext } from "./tacticalCommands";

/** The fighter acting starts a strike at an enemy within its reach, who turns to face it: a plain one, or the one asked for. What it does is known only once its blow lands (`landBlow`). */
export function strike(state: TacticalState, command: Extract<TacticalCommand, { type: "strike" }>, context: TacticalContext): TacticalOutcome {
  const acting = actingFighter(state, command.sideId, command.fighterId, "strike", context);
  if (!acting.ok) return refused(acting.refusal);
  const { fighter, activation } = acting;
  const asking = askingsOf(state, fighter, context).find(({ trait, kind }) => trait.id === command.trait && kind.asked === "blow");
  if (command.trait !== undefined && !asking) return refused({ code: "unknownTrait", traitId: command.trait });
  if (asking && hasAskedFor(activation, asking.trait.id)) return refused({ code: "alreadyUsed", traitId: asking.trait.id });
  const target = findBattleFighter(state.battle, command.targetId);
  if (!target) return refused({ code: "unknownFighter", fighterId: command.targetId });
  if (target.sideId === fighter.sideId) return refused({ code: "notAnEnemy", fighterId: target.id });
  if (!isStanding(target)) return refused({ code: "fighterDown", fighterId: target.id });
  const plan = bestStrike(state, fighter, target, turnLeft(state.battle, fighter, activation, context).effort, context, asking?.trait);
  if (!plan) return refused(whyNoBlow(state, fighter, target, context, asking?.trait));
  const { weapon, points } = plan.first;
  const empties = loadingOf(fighter, weapon, context) > 0;
  return underWay(fighter.id, (since) => striking(since, target, weapon, state, context.playback, asking?.trait.id), state, {
    type: "swung",
    attackerId: fighter.id,
    defenderId: target.id,
    weaponId: weapon.id,
    points,
    ...(asking && { trait: asking.trait.id }),
    ...(empties && { empties }),
  });
}

/** One of a side calls somebody, as by ringing a bell: in a fight the one acting, for action points and once a turn, else any of them. */
export function call(state: TacticalState, { sideId, fighterId, trait: traitId }: Extract<TacticalCommand, { type: "call" }>, context: TacticalContext): TacticalOutcome {
  const acting = state.phase === "fighting" ? actingFighter(state, sideId, fighterId, "call", context) : null;
  const problem = acting ? (acting.ok ? null : acting.refusal) : walkingProblem(state, sideId, [fighterId]);
  if (problem) return refused(problem);
  const fighter = findBattleFighter(state.battle, fighterId) as BattleFighter;
  const asking = askingsOf(state, fighter, context).find(({ trait, kind }) => trait.id === traitId && kind.asked === "call");
  if (!asking) return refused({ code: "unknownTrait", traitId });
  const { trait, kind, weapon } = asking;
  const points = kind.points?.(trait) ?? 0;
  if (acting?.ok) {
    if (hasAskedFor(acting.activation, trait.id)) return refused({ code: "alreadyUsed", traitId });
    if (turnLeft(state.battle, fighter, acting.activation, context).effort.points < points) return refused({ code: "tooFewPoints", needs: points });
  }
  return underWay(fighterId, (since) => calling(since, weapon, state.battle.clock, context.playback.strike(weapon, 0), trait.id), state, { type: "called", fighterId, weaponId: weapon.id, trait: trait.id, ...(acting && { points }) });
}

/** The fighter acting loads again what they have shot with, and may go on with what is left of their turn. */
export function load(state: TacticalState, { sideId, fighterId, weaponId }: Extract<TacticalCommand, { type: "load" }>, context: TacticalContext): TacticalOutcome {
  const acting = actingFighter(state, sideId, fighterId, "load", context);
  if (!acting.ok) return refused(acting.refusal);
  const { fighter, activation } = acting;
  const empty = toLoad(state, fighter, context).find(({ weapon }) => weapon.id === weaponId);
  if (!empty) return refused({ code: "nothingToLoad", weaponId });
  const { points } = empty;
  if (turnLeft(state.battle, fighter, activation, context).effort.points < points) return refused({ code: "tooFewPoints", needs: points });
  return accepted(state, { type: "loaded", fighterId, weaponId, points });
}
