import { describe, expect, it } from "vitest";
import { setUpTactics } from "../../../../src/application/battle/tactics/setUpTactics";
import { TacticalSession } from "../../../../src/application/battle/tactics/tacticalSession";
import { applyTacticalEvents, battleAfter } from "../../../../src/domain/battle/applyTacticalEvent";
import type { BattleFighter } from "../../../../src/domain/battle/battleState";
import { isStanding } from "../../../../src/domain/battle/battleState";
import { doneStriking } from "../../../../src/domain/battle/blow";
import type { TacticalCommand } from "../../../../src/domain/battle/tacticalCommand";
import type { TacticalSessionEvent } from "../../../../src/domain/battle/tacticalEvents";
import type { TacticalState } from "../../../../src/domain/battle/tacticalState";
import { SimpleEventBus } from "../../../../src/infrastructure/events/simpleEventBus";
import { SeededRandom } from "../../../../src/infrastructure/random/seededRandom";
import { GUARDED_GROUND } from "../../../../src/rules/battle/tactics/guardedGround";
import { TacticalAi } from "../../../../src/rules/battle/tactics/tacticalAi";
import { boardOf, tacticalContext, weaponOf } from "../../support/battleFixtures";
import { PLAYED_OUT } from "../../support/playedBattle";

const FRAME = 0.2;
const MOST_MOVES = 400;
const BAND = 4;

/** A small battle between a band that walks in, played as the computer plays the others, and those who keep watch; and what it announced. */
function skirmish(seed = 11) {
  const random = new SeededRandom(seed);
  const context = { ...tacticalContext(random), random };
  const weapons = [weaponOf("club", 1, 3, 4, 2, 4)];
  const fighters = (side: string) => Array.from({ length: BAND }, (_, index) => ({ id: `${side}-${index}`, name: `${side} ${index}`, recruitId: "rioter", stats: { move: 5, toughness: 3, wounds: 8, size: 2 }, weapons }));
  const side = (id: string) => ({ id, name: id, warbandTypeId: "mob" });
  const state = setUpTactics({ board: boardOf(), space: context.space, plan: GUARDED_GROUND, tactics: context.tactics, random, intruders: { side: side("south"), fighters: fighters("south") }, guards: { side: side("north"), fighters: fighters("north") } });
  const bus = new SimpleEventBus<TacticalSessionEvent>();
  const heard: TacticalSessionEvent[] = [];
  bus.subscribe((event) => heard.push(event));
  const session = new TacticalSession(context, bus, state);
  return { session, heard, random };
}

/** Sends the whole band to the first of the others who still stands, or is done once nobody does. */
function nextOrder({ battle }: TacticalState): TacticalCommand {
  const own = battle.fighters.filter((fighter) => fighter.sideId === "south" && isStanding(fighter));
  const goal = battle.fighters.find((fighter) => fighter.sideId === "north" && isStanding(fighter));
  if (!goal) return { type: "finish", sideId: "south" };
  return { type: "send", sideId: "south", fighterIds: own.map(({ id }) => id), to: goal.at };
}

/** Lets the side to act make its next move and plays it out; whether there was one to make. */
function move(session: TacticalSession): boolean {
  const { state, context } = session;
  if (state.phase === "over") return false;
  session.dispatch(state.phase === "walking" ? nextOrder(state) : (new TacticalAi().decide(state, state.sideToAct, context) ?? { type: "endActivation", sideId: state.sideToAct }));
  for (let passed = 0; passed < PLAYED_OUT && session.busy; passed += FRAME) session.advance(FRAME);
  return true;
}

function play(session: TacticalSession, moves = MOST_MOVES): void {
  for (let made = 0; made < moves && move(session); made += 1);
}

/**
 * The battle without its clock, which only fighters' breath follows and no event tells, and each fighter facing a direction, however long
 * the way they last looked along was, with their last strike played out. While the band walks about, only roughly is it told which way
 * each of them came to face, as they step aside for one another on the way: a fight puts that right as it begins.
 */
const asItStands = ({ battle, ...state }: TacticalState) => {
  const direction = ({ sideId, facing }: BattleFighter) => (state.phase === "walking" && sideId === "south" ? "about" : Math.atan2(facing.x, facing.z).toFixed(6));
  return { ...state, battle: { ...battle, clock: 0, fighters: battle.fighters.map((fighter) => ({ ...doneStriking(fighter, Infinity), facing: direction(fighter) })) } };
};

describe("a battle made again from what happened in it", () => {
  it("stands after every move just as the battle that was played did", () => {
    const { session, heard } = skirmish();
    let moves = 0;
    while (moves < MOST_MOVES && move(session)) {
      moves += 1;
      expect(asItStands(battleAfter(session.steps, session.steps.length))).toEqual(asItStands(session.state));
    }
    expect(session.state.phase).toBe("over");
    const kinds = new Set(heard.map(({ type }) => type));
    for (const type of ["sent", "cameThisFar", "sighted", "fightBegan", "fightEnded", "roundStarted", "activated", "walked", "swung", "strikeRolled", "struck", "fighterDown", "activationEnded", "battleWon"]) expect(kinds).toContain(type);
  });

  it("is the same from its course alone, as it is kept", () => {
    const { session } = skirmish();
    play(session);
    const [opening, ...since] = JSON.parse(JSON.stringify(session.course)) as typeof session.course;
    expect(opening?.type === "battleOpened" && asItStands(applyTacticalEvents(opening.battle, since))).toEqual(asItStands(session.state));
  });

  it("knows who retreated", () => {
    const { session } = skirmish();
    play(session, 3);
    session.dispatch({ type: "retreat", sideId: "south" });
    expect(battleAfter(session.steps, session.steps.length)).toMatchObject({ phase: "over", retreated: "south" });
  });

  it("knows how it was ended by hand: who fell then, to which injury, and who won", () => {
    const { session } = skirmish();
    play(session, 3);
    const [own] = session.state.battle.fighters.filter(({ sideId }) => sideId === "south");
    session.dispatch({ type: "endAs", winnerId: "north", fallen: { [own!.id]: "lost-eye" } });
    expect(session.state).toMatchObject({ phase: "over", retreated: "south", injuries: { [own!.id]: "lost-eye" } });
    expect(asItStands(battleAfter(session.steps, session.steps.length))).toEqual(asItStands(session.state));
  });
});

describe("going back in a battle", () => {
  it("puts the battle and its dice back, so that the same moves roll the same", () => {
    const { session, random } = skirmish();
    play(session, 12);
    const then = { step: session.steps.length, state: asItStands(session.state), dice: random.position };
    play(session);
    const ended = asItStands(session.state);
    expect(ended.phase).toBe("over");
    session.goBack(then.step);
    expect(asItStands(session.state)).toEqual(then.state);
    expect(random.position).toBe(then.dice);
    play(session);
    expect(asItStands(session.state)).toEqual(ended);
  });

  it("lets the clock run on, tells of it, and leaves what was gone back from out of the course", () => {
    const { session, heard } = skirmish();
    play(session, 4);
    const [step, course, clock] = [session.steps.length, session.course, session.state.battle.clock];
    play(session, 6);
    const later = session.state.battle.clock;
    expect(later).toBeGreaterThan(clock);
    session.goBack(step);
    expect(session.state.battle.clock).toBe(later);
    expect(heard.at(-1)).toEqual({ type: "wentBack", to: step });
    expect(session.course).toEqual(course);
  });
});
