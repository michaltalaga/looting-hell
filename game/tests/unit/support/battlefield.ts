import { handleTacticalCommand } from "../../../src/application/battle/tactics/tacticalCommands";
import { TacticalSession } from "../../../src/application/battle/tactics/tacticalSession";
import type { BattleFighter } from "../../../src/domain/battle/battleState";
import { findBattleFighter } from "../../../src/domain/battle/battleState";
import type { Board } from "../../../src/domain/battle/board";
import type { Trait } from "../../../src/domain/battle/trait";
import type { Point } from "../../../src/domain/battle/point";
import type { TacticalKnowledge } from "../../../src/domain/battle/ports/tacticalRules";
import type { TacticalSessionEvent } from "../../../src/domain/battle/tacticalEvents";
import { SimpleEventBus } from "../../../src/infrastructure/events/simpleEventBus";
import { SeededRandom } from "../../../src/infrastructure/random/seededRandom";
import { boardOf, fighterOf, tacticalContext, tacticalOf, weaponOf } from "./battleFixtures";

/** A frame of these battles, in seconds. */
export const FRAME = 0.05;
/** Longer than any walk over these boards takes, in seconds. */
const LONG_ENOUGH = 60;
export const NORTH: Point = { x: 0, z: 1 };
export const SOUTH: Point = { x: 0, z: -1 };
/** Wounds no blow of these tests takes all of. */
const STURDY = { wounds: 200, woundsLeft: 200 };

export const typesOf = (events: readonly { readonly type: string }[]): readonly string[] => events.map(({ type }) => type);

/** What is otherwise on a field: its board, who keeps watch with whom, how far the player's weapons reach and from how far they are heard, and the stops of the round each group walks, by the group's first. */
export interface FieldMore {
  readonly board?: Board;
  readonly watches?: readonly (readonly string[])[];
  readonly range?: number;
  readonly noise?: number;
  /** What the player's weapons, and the player's fighters themselves, have of their own. */
  readonly traits?: { readonly weapons?: readonly Trait[]; readonly fighters?: readonly Trait[] };
  /** What of the game's rules is otherwise. */
  readonly rules?: Partial<TacticalKnowledge>;
  readonly rounds?: Readonly<Record<string, readonly (readonly [number, number])[]>>;
  /** Which guards keep something they don't leave. */
  readonly keeping?: readonly string[];
  /** Which guards go by the band's permit. */
  readonly letBy?: readonly string[];
}

/** Those of the south walking about freely on a board, and those of the north who keep watch, each group's ids given. */
export function field(own: readonly (readonly [string, number, number])[], guards: readonly (readonly [string, number, number, Point?])[], { board = boardOf(), watches = [guards.map(([id]) => id)], range = 1, noise, traits = {}, rules = {}, rounds = {}, keeping = [], letBy }: FieldMore = {}) {
  const random = new SeededRandom(4);
  const context = { ...tacticalContext(random, board), ...rules, random };
  const cell = (x: number, z: number) => context.space.cellAt({ x, z }) as Point;
  const fighters = [
    ...own.map(([id, x, z]) => fighterOf(id, "south", { at: cell(x, z), facing: NORTH, ...STURDY, ...(traits.fighters && { traits: traits.fighters }) })),
    ...guards.map(([id, x, z, facing = SOUTH]) => fighterOf(id, "north", { at: cell(x, z), facing, ...STURDY })),
  ];
  const patrols = watches.flatMap((who) => (rounds[who[0] ?? ""] ? [{ who, stops: rounds[who[0] ?? ""]!.map(([x, z]) => cell(x, z)) }] : []));
  const arms = Object.fromEntries(own.map(([id]) => [id, [{ ...weaponOf("Cleaver", { reach: range, noise }), ...(traits.weapons && { traits: traits.weapons }) }]]));
  const state = tacticalOf(fighters, { battle: { ...tacticalOf(fighters).battle, board }, phase: "walking", round: 0, watches, patrols, unaware: guards.map(([id]) => id), keeping, arms, ...(letBy && { permit: { asking: letBy, letBy: [], shown: null } }) });
  const bus = new SimpleEventBus<TacticalSessionEvent>();
  const heard: TacticalSessionEvent[] = [];
  bus.subscribe((event) => heard.push(event));
  const session = new TacticalSession(context, bus, state);
  const fighter = (id: string) => findBattleFighter(session.state.battle, id) as BattleFighter;
  /** Lets time pass until this holds; whether it came to that. */
  const until = (holds: () => boolean) => {
    for (let passed = 0; passed < LONG_ENOUGH && !holds(); passed += FRAME) session.advance(FRAME);
    return holds();
  };
  return { session, context, heard, cell, fighter, until, attempt: (command: Parameters<typeof handleTacticalCommand>[1]) => handleTacticalCommand(session.state, command, context) };
}

/** Walks these on to a spot, past every stop at the sight of somebody, until the fight has begun. */
export function walkIntoTheFight({ session, until }: Pick<ReturnType<typeof field>, "session" | "until">, fighterIds: readonly string[], to: Point): void {
  const stands = () => fighterIds.every((id) => findBattleFighter(session.state.battle, id)?.route.length === 0);
  while (session.state.phase === "walking") {
    if (!session.dispatch({ type: "send", sideId: "south", fighterIds, to }).ok || !until(() => session.state.phase === "fighting" || stands())) return;
  }
}
