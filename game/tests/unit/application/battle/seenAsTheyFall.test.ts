import { describe, expect, it } from "vitest";
import type { TacticalBattle } from "../../../../src/application/battle/tactics/tacticalBattle";
import type { BattleFighterId } from "../../../../src/domain/battle/battleState";
import { isStanding } from "../../../../src/domain/battle/battleState";
import { seenBy } from "../../../../src/domain/battle/sight";
import { context } from "../../support/fixtures";
import { begin, FRAME, openedBattle } from "../../support/playedBattle";
import { repeatUntil } from "../../support/repeatUntil";

const SEEDS = [1, 2, 3, 4];
/** Longer than anything a battle still plays out once it is over, in seconds. */
const LONG_AFTER = 20;
/** Frames a battle nobody fights back in takes at most. */
const MOST_FRAMES = 50_000;

const standing = (battle: TacticalBattle, sideId: string) => battle.state.battle.fighters.filter((fighter) => fighter.sideId === sideId && isStanding(fighter));
/** The enemies on their feet whom the player is shown. */
const inSight = (battle: TacticalBattle): readonly BattleFighterId[] => battle.shown.fighters.filter((fighter) => fighter.sideId !== battle.sideId && isStanding(fighter)).map(({ id }) => id).sort();

/** Has one of the player's fighters who may act do nothing in their turn, if it is one. */
function passTurn(battle: TacticalBattle): void {
  const { state, sideId } = battle;
  if (state.phase !== "fighting" || state.sideToAct !== sideId || battle["deps"].session.busy) return;
  const next = standing(battle, sideId).find(({ id }) => !state.spent.includes(id));
  battle.handle({ type: "chooseFighter", fighterId: next?.id ?? expect.fail("Nobody is left to act") });
  battle.handle({ type: "endActivation" });
}

/** The battle a frame later, the player passing whenever it is their turn. */
function goOn(battle: TacticalBattle): void {
  passTurn(battle);
  battle.frame(FRAME);
}

/** Somebody of the player's struck down: the enemies in sight as the blow came, and just after it. */
interface Fall {
  readonly before: readonly BattleFighterId[];
  readonly after: readonly BattleFighterId[];
}

/** Plays a battle whose player never strikes until they have lost it, and tells how each of theirs fell. */
function lost(seed: number, goesBack = false) {
  const opened = openedBattle({ goesBack }, seed);
  const { battle } = opened;
  const falls: Fall[] = [];
  begin(battle);
  for (let frame = 0; frame < MOST_FRAMES && battle.state.phase !== "over"; frame += 1) {
    passTurn(battle);
    const [before, stood] = [inSight(battle), standing(battle, battle.sideId).length];
    battle.frame(FRAME);
    if (standing(battle, battle.sideId).length < stood) falls.push({ before, after: inSight(battle) });
  }
  expect(battle.state.phase).toBe("over");
  return { ...opened, falls };
}

/** The enemies whom those of the player's who still stand see. */
const seenByThose = (battle: TacticalBattle): readonly BattleFighterId[] => {
  const { space, tactics } = battle["deps"].session.context;
  return [...seenBy(battle.state.battle, battle.sideId, space, tactics)].sort();
};

/** Plays a battle until somebody of the player's falls who alone saw one of the enemies, or until it is over. */
function untilOnlyTheFallenSaw(seed: number): TacticalBattle {
  const { battle } = openedBattle({}, seed);
  begin(battle);
  repeatUntil(() => battle.state.phase !== "fighting" || inSight(battle).length !== seenByThose(battle).length, () => goOn(battle));
  return battle;
}

describe("the enemies in sight as one of the player's fighters is struck down", () => {
  it.each(SEEDS)("stay in sight at every fall, whoever struck among them (battle %i)", (seed) => {
    const { falls } = lost(seed);
    expect(falls.length).toBeGreaterThan(1);
    for (const { before, after } of falls) {
      expect(before.length).toBeGreaterThan(0);
      expect(after).toEqual(before);
    }
  });

  it("stay for good once nobody of the player's stands, and finish what they were doing before the player's eyes", () => {
    const { battle, falls } = lost(1);
    const last = falls.at(-1)?.after;
    const striker = battle.shown.fighters.find(({ activity }) => activity === "striking");
    expect(last).toContain(striker?.id);
    // The rest of the strike is watched at its own pace, not skipped through as what nobody sees is.
    battle.frame(FRAME);
    expect(battle.shown.fighters.find(({ id }) => id === striker?.id)?.activity).toBe("striking");
    for (let passed = 0; passed < LONG_AFTER; passed += FRAME) battle.frame(FRAME);
    expect(inSight(battle)).toEqual(last);
  });

  it("stay where the battle is ended by hand and all of the player's fall at once", () => {
    const { battle } = openedBattle({ injuries: context().ruleset.injuries }, 1);
    begin(battle);
    repeatUntil(() => inSight(battle).length > 0, () => goOn(battle));
    const before = inSight(battle);
    for (const { id } of standing(battle, battle.sideId)) battle.handle({ type: "pickFate", fighterId: id, fateId: "rolled" });
    battle.handle({ type: "pickOutcome", won: false });
    battle.handle({ type: "endByHand" });
    expect(standing(battle, battle.sideId)).toEqual([]);
    expect(inSight(battle)).toEqual(before);
  });

  it("are hidden again, those whom nobody who stands sees, as soon as something else happens", () => {
    const battle = SEEDS.map(untilOnlyTheFallenSaw).find(({ state }) => state.phase === "fighting") ?? expect.fail("Nobody was seen by the fallen alone in any of these battles");
    const { session } = battle["deps"];
    const seenByTheStanding = () => seenByThose(battle);
    const steps = session.steps.length;
    repeatUntil(() => session.steps.length > steps, () => {
      expect(inSight(battle).length).toBeGreaterThan(seenByTheStanding().length);
      goOn(battle);
    });
    expect(battle.state.phase).toBe("fighting");
    expect(inSight(battle)).toEqual(seenByTheStanding());
  });

  it("are in sight again where the player goes back to that moment", () => {
    const { battle, view } = lost(1, true);
    const over = { step: battle["deps"].session.steps.length, seen: inSight(battle) };
    battle.handle(view.last.banner?.goBack?.intent ?? expect.fail("The end can't be taken back"));
    expect(battle.state.phase).toBe("fighting");
    battle.handle({ type: "goBack", to: over.step });
    expect(battle.state.phase).toBe("over");
    expect(inSight(battle)).toEqual(over.seen);
  });
});
