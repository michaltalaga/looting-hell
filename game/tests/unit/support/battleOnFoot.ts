import { TacticalSession } from "../../../src/application/battle/tactics/tacticalSession";
import type { BattleFighter, BattleState } from "../../../src/domain/battle/battleState";
import { findBattleFighter } from "../../../src/domain/battle/battleState";
import type { Point } from "../../../src/domain/battle/point";
import type { TacticalKnowledge } from "../../../src/domain/battle/ports/tacticalRules";
import type { TacticalSessionEvent } from "../../../src/domain/battle/tacticalEvents";
import type { TacticalState } from "../../../src/domain/battle/tacticalState";
import { SimpleEventBus } from "../../../src/infrastructure/events/simpleEventBus";
import { SeededRandom } from "../../../src/infrastructure/random/seededRandom";
import { battleOf, fighterOf, tacticalContext, tacticalOf } from "./battleFixtures";

const FRAME = 0.05;
/** Longer than any walk over a board takes, in seconds. */
const LONG_ENOUGH = 60;

/** What there is in the battle besides its fighters: its board, which it must have, and what the band came for or may take. */
type Given = Pick<BattleState, "board"> & Partial<BattleState>;

/** A battle in which the south walks about freely, or fights if it is told so: whoever is named with an `x` keeps watch for the north, or fights for it. By the game's own rules, but for these. */
export function battleOnFoot(places: Readonly<Record<string, Point>>, given: Given, more: Partial<TacticalState> = {}, rules: Partial<TacticalKnowledge> = {}) {
  const random = new SeededRandom(4);
  const context = { ...tacticalContext(random, given.board), ...rules, random };
  const fighters = Object.entries(places).map(([id, at]) => fighterOf(id, id.startsWith("x") ? "north" : "south", { at, facing: { x: 0, z: 1 } }));
  const guards = fighters.filter(({ sideId }) => sideId === "north").map(({ id }) => id);
  const bus = new SimpleEventBus<TacticalSessionEvent>();
  const heard: TacticalSessionEvent[] = [];
  bus.subscribe((event) => heard.push(event));
  const walking = more.phase === "fighting" ? {} : { phase: "walking" as const, round: 0, unaware: guards, sighted: guards };
  const session = new TacticalSession(context, bus, tacticalOf(fighters, { battle: battleOf(fighters, given), watches: [guards], ...walking, ...more }));
  const fighter = (id: string) => findBattleFighter(session.state.battle, id) as BattleFighter;
  const until = (holds: () => boolean, look: () => void = () => undefined) => {
    for (let passed = 0; passed < LONG_ENOUGH && !holds(); passed += FRAME) {
      session.advance(FRAME);
      look();
    }
    return holds();
  };
  const send = (to: Point, ...fighterIds: string[]) => session.dispatch({ type: "send", sideId: "south", fighterIds, to });
  const told = (type: TacticalSessionEvent["type"]) => heard.filter((event) => event.type === type);
  /** All of these are struck down at once, as if they had never been in anybody's way. */
  const fell = (...ids: readonly string[]) => {
    const { state } = session;
    session["current"] = { ...state, battle: { ...state.battle, fighters: state.battle.fighters.map((one) => (ids.includes(one.id) ? { ...one, activity: "down", woundsLeft: 0 } : one)) } };
  };
  return { session, heard, fighter, until, send, told, fell, arrived: (id: string) => () => fighter(id).route.length === 0 };
}

/** How long a look at a battle takes, in seconds. */
export const LOOK = FRAME;
