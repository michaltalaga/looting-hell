import { TacticalBattle } from "../../../src/application/battle/tactics/tacticalBattle";
import { TacticalSession } from "../../../src/application/battle/tactics/tacticalSession";
import type { BattleFighter } from "../../../src/domain/battle/battleState";
import { findBattleFighter, isStanding } from "../../../src/domain/battle/battleState";
import type { Point } from "../../../src/domain/battle/point";
import type { Prize } from "../../../src/domain/battle/prize";
import type { TacticalController } from "../../../src/domain/battle/ports/tacticalController";
import type { TacticalSessionEvent } from "../../../src/domain/battle/tacticalEvents";
import type { TacticalState } from "../../../src/domain/battle/tacticalState";
import { SimpleEventBus } from "../../../src/infrastructure/events/simpleEventBus";
import { SeededRandom } from "../../../src/infrastructure/random/seededRandom";
import { AVERAGE, battleOf, boardOf, fighterOf, tacticalContext, tacticalOf } from "./battleFixtures";
import { FRAME, RecordingTacticalView } from "./playedBattle";

/** Steps everybody has. */
export const MOVE = 4;
export const FIELD = boardOf({ width: 24, depth: 36 });

/** An enemy who lets every turn pass. */
export const IDLE: TacticalController = {
  decide: (state, sideId) => {
    const ready = state.battle.fighters.find((fighter) => fighter.sideId === sideId && isStanding(fighter) && !state.spent.includes(fighter.id));
    return state.activation || !ready ? { type: "endActivation", sideId } : { type: "activate", sideId, fighterId: ready.id };
  },
};

/** A fight in round one, the player's side to act, between these: the player's go by letters from the beginning of the alphabet, the enemy from its end. */
export function fightOf(places: Readonly<Record<string, readonly [number, number]>>, more: Partial<TacticalState> = {}, computer = IDLE, board = FIELD, prize: (at: (x: number, z: number) => Point) => Prize | undefined = () => undefined, rules: Partial<ConstructorParameters<typeof TacticalSession>[0]> = {}) {
  const random = new SeededRandom(3);
  const context = { ...tacticalContext(random, board), random, ...rules };
  const cell = (x: number, z: number) => context.space.cellAt({ x, z }) as Point;
  const fighters = Object.entries(places).map(([id, [x, z]]) => fighterOf(id, id < "m" ? "south" : "north", { at: cell(x, z), stats: { ...AVERAGE, points: MOVE, wounds: 9 }, wounds: 9, woundsLeft: 9 }));
  const bus = new SimpleEventBus<TacticalSessionEvent>();
  const view = new RecordingTacticalView();
  const session = new TacticalSession(context, bus, tacticalOf(fighters, { battle: battleOf(fighters, { board, prize: prize(cell) }), ...more }));
  const battle = new TacticalBattle({ session, bus, sideId: "south", computer, kinds: [], view, finish: () => undefined });
  battle.start();
  const heard: string[] = [];
  battle.listen((event) => heard.push("fighterId" in event ? `${event.type} ${event.fighterId}` : event.type));
  const one = (id: string) => findBattleFighter(battle.state.battle, id) as BattleFighter;
  return {
    battle,
    session,
    view,
    heard,
    cell,
    one,
    space: context.space,
    choose: (fighterId: string) => battle.handle({ type: "chooseFighter", fighterId }),
    go: (x: number, z: number) => battle.handle({ type: "pointAtCell", at: cell(x, z) }),
    strike: (fighterId: string) => battle.handle({ type: "pointAtFighter", fighterId }),
    end: () => battle.handle({ type: "endActivation" }),
    standing: (id: string) => view.last.fighters.find((card) => card.id === id)?.standing,
    walking: () => battle.state.battle.fighters.filter(({ route }) => route.length > 0).map(({ id }) => id),
    isAt: (id: string, x: number, z: number) => context.space.sameCell(one(id).at, cell(x, z)),
    /** Lets this many seconds pass, or until something is so. */
    wait: (seconds: number, until = () => false) => {
      for (let passed = 0; passed < seconds && !until(); passed += FRAME) battle.frame(FRAME);
    },
  };
}
