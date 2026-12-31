import type { TacticalOutcome } from "../../../src/application/battle/tactics/commandOutcome";
import { landBlow } from "../../../src/application/battle/tactics/landBlow";
import type { TacticalContext } from "../../../src/application/battle/tactics/tacticalCommands";
import { handleTacticalCommand } from "../../../src/application/battle/tactics/tacticalCommands";
import type { TacticalStep } from "../../../src/application/battle/tactics/turns";
import type { Ailment, AilmentKind } from "../../../src/domain/battle/ailments";
import { ailmentOf } from "../../../src/domain/battle/ailments";
import type { BattleFighter, BattleFighterId } from "../../../src/domain/battle/battleState";
import { findBattleFighter } from "../../../src/domain/battle/battleState";
import type { TacticalCommand } from "../../../src/domain/battle/tacticalCommand";
import type { TacticalFact } from "../../../src/domain/battle/tacticalEvents";
import type { TacticalState } from "../../../src/domain/battle/tacticalState";
import type { Trait } from "../../../src/domain/battle/trait";
import type { Weapon } from "../../../src/domain/battle/weapon";
import type { Params } from "../../../src/domain/model/abilities";
import { ScriptedRandom } from "./fixtures";
import { AVERAGE, fighterOf, tacticalContext, tacticalOf } from "./battleFixtures";

/** A trait of this kind, named for it, with these numbers. */
export function traitOf(kind: string, params: Params = {}, more: Partial<Trait> = {}): Trait {
  return { id: kind, name: kind, rule: `What ${kind} does.`, kind, params, ...more };
}

/** The weapon with these traits of its own. */
export const having = (weapon: Weapon, ...traits: readonly Trait[]): Weapon => ({ ...weapon, traits });

/** Dice by which every blow hits, for the least it does, and those by which every blow misses. */
export const HITTING = () => new ScriptedRandom([0]);
export const MISSING = () => new ScriptedRandom([0.999]);

/** Somebody who stands a good many blows, and may act for six points in a turn. */
export function sturdy(id: BattleFighterId, sideId: string, x: number, z: number, { space }: Pick<TacticalContext, "space">, more: Partial<BattleFighter> = {}): BattleFighter {
  const at = space.cellAt({ x, z });
  if (!at) throw new Error(`Nobody can stand at ${x}, ${z}`);
  return fighterOf(id, sideId, { at, wounds: 30, woundsLeft: 30, stats: { ...AVERAGE, points: 6 }, ...more });
}

/** A fight under way in which "a" of the south acts, as each of these stands and with these weapons. */
export function fightWith(fighters: readonly BattleFighter[], arms: TacticalState["arms"], more: Partial<TacticalState> = {}): TacticalState {
  return tacticalOf(fighters, { arms, activation: { fighterId: "a", did: [] }, ...more });
}

/** What came of an order; an error where it is refused. */
export function done(outcome: TacticalOutcome): TacticalStep {
  if (!outcome.ok) throw new Error(`Refused: ${outcome.refusal.code}`);
  return outcome;
}

/** Why an order is refused; null where it isn't. */
export const refusalOf = (outcome: TacticalOutcome) => (outcome.ok ? null : outcome.refusal.code);

export interface Struck {
  readonly by?: BattleFighterId;
  readonly at?: BattleFighterId;
  /** What they were asked to do in place of a plain blow, by its id. */
  readonly trait?: string;
}

const strikeOf = (state: TacticalState, { by = "a", at = "x", trait }: Struck): TacticalCommand => ({ type: "strike", sideId: findBattleFighter(state.battle, by)?.sideId ?? "", fighterId: by, targetId: at, ...(trait !== undefined && { trait }) });

/** What comes of the order to strike, before anything lands. */
export const orderedToStrike = (state: TacticalState, struck: Struck, context: TacticalContext) => handleTacticalCommand(state, strikeOf(state, struck), context);

/** Strikes, and waits until the blow has landed and whoever it sent anywhere is there. */
export function strikes(state: TacticalState, struck: Struck = {}, context: TacticalContext = tacticalContext(HITTING())): TacticalStep {
  const swung = done(orderedToStrike(state, struck, context));
  const landed = landBlow({ ...swung.state, battle: context.playback.advance(swung.state.battle, ENOUGH) }, context);
  return { state: { ...landed.state, battle: context.playback.advance(landed.state.battle, ENOUGH) }, events: [...swung.events, ...landed.events] };
}

/** Longer than any blow or way of a test takes, in seconds. */
const ENOUGH = 20;

export const orders = (state: TacticalState, command: TacticalCommand, context: TacticalContext): TacticalStep => done(handleTacticalCommand(state, command, context));

export function one(state: TacticalState, id: BattleFighterId): BattleFighter {
  const fighter = findBattleFighter(state.battle, id);
  if (!fighter) throw new Error(`Nobody is called ${id}`);
  return fighter;
}

/** What this one suffers from, of one kind. */
export const ails = (state: TacticalState, id: BattleFighterId, kind: AilmentKind): Ailment | undefined => ailmentOf(one(state, id), kind);

/** The things of one type that happened. */
export function told<Type extends TacticalFact["type"]>(events: readonly TacticalFact[], type: Type): readonly Extract<TacticalFact, { type: Type }>[] {
  return events.filter((event): event is Extract<TacticalFact, { type: Type }> => event.type === type);
}
