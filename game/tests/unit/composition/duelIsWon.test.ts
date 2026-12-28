import { describe, expect, it } from "vitest";
import type { TacticalBattle } from "../../../src/application/battle/tactics/tacticalBattle";
import { composeTrial, placeFrom } from "../../../src/composition/composeTrial";
import type { BattleFighter } from "../../../src/domain/battle/battleState";
import { SeededRandom } from "../../../src/infrastructure/random/seededRandom";
import { PACES } from "../../../src/rules/battle/tactics/paces";
import { DUEL_WON } from "../../e2e/dice.ts";

/** What fast and slow machines make of a frame, in seconds. */
const FRAMES = [0.017, 0.1, 0.33, 0.8];
/** Longer than it takes, in seconds. */
const LONG_ENOUGH = 600;
/** `SEEDS=300 npx vitest run duelIsWon` names every one up to there that would do, for when a change to the game has this one lost. */
const TRIED = Number(process.env["SEEDS"] ?? 0);

/** How the fight begins: the enemy notices the player's on the way, or the player's falls upon them once they are in sight. */
const OPENERS = ["noticed", "attacking"] as const;

/** One against one, as the browser test has it: the player's goes for the enemy, then stands and strikes back. Says how it ends. */
function duel(seed: number, opener: (typeof OPENERS)[number], frame: number): string {
  const [pace] = PACES.toReversed();
  const { battle } = composeTrial({ fightersASide: 1, place: placeFrom(""), view: { show: () => {} }, random: new SeededRandom(seed), pace: () => pace!, finish: () => {} });
  battle.start();
  const [own, enemy] = [() => battle.state.battle.fighters[0]!, () => battle.state.battle.fighters[1]!];
  for (let passed = 0; passed < LONG_ENOUGH; passed += frame) {
    if (battle.state.phase === "over") return "over";
    if (own().woundsLeft > 0 && enemy().woundsLeft === 0) return battle.state.phase;
    if (battle.state.phase === "walking") goFor(battle, own(), enemy(), opener);
    else strikeBack(battle, own());
    battle.frame(frame);
  }
  return "never ends";
}

function goFor(battle: TacticalBattle, own: BattleFighter, enemy: BattleFighter, opener: (typeof OPENERS)[number]): void {
  if (own.route.length > 0) return;
  const isInSight = battle.shown.fighters.some(({ id }) => id === enemy.id);
  battle.handle(opener === "attacking" && isInSight ? { type: "pointAtFighter", fighterId: enemy.id } : { type: "pointAtCell", at: enemy.at });
}

function strikeBack(battle: TacticalBattle, own: BattleFighter): void {
  const { state, sideId, highlights } = battle;
  if (state.sideToAct !== sideId || battle["deps"].session.busy) return;
  if (!state.activation) battle.handle({ type: "chooseFighter", fighterId: own.id });
  else battle.handle(highlights.aims[0] ? { type: "pointAtFighter", fighterId: highlights.aims[0].fighterId } : { type: "endActivation" });
}

const everyWay = OPENERS.flatMap((opener) => FRAMES.map((frame) => ({ opener, frame })));

describe("the dice of the browser test in which nobody of the enemy is left", () => {
  it.each(everyWay)("have the player's fighter win, $opener, at $frame s a frame", ({ opener, frame }) => {
    expect(duel(DUEL_WON, opener, frame)).toBe("walking");
  });

  it.runIf(TRIED > 0)("could be others", { timeout: 3_600_000 }, () => {
    const seeds = Array.from({ length: TRIED }, (_, index) => index + 1);
    expect(seeds.filter((seed) => everyWay.every(({ opener, frame }) => duel(seed, opener, frame) === "walking"))).toEqual([]);
  });
});
