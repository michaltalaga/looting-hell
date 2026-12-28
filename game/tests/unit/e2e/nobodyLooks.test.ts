import { describe, expect, it } from "vitest";
import { goalSigns } from "../../../src/application/battle/tactics/goalSign";
import type { TacticalBattle } from "../../../src/application/battle/tactics/tacticalBattle";
import type { TacticalIntent } from "../../../src/application/battle/tactics/tacticalIntent";
import { composeGame } from "../../../src/composition/composeGame";
import { composeTactics } from "../../../src/composition/composeTactics";
import type { BattleReportSource } from "../../../src/domain/ports/battleReportSource";
import { SimulatedBattle } from "../../../src/infrastructure/battle/simulatedBattle";
import { SeededRandom } from "../../../src/infrastructure/random/seededRandom";
import { MemoryCampaignStore } from "../../../src/infrastructure/storage/memoryCampaignStore";
import { HeadlessStrategicView } from "../../../src/presentation/headless/headlessStrategicView";
import { PACES } from "../../../src/rules/battle/tactics/paces";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { NOBODY_LOOKS, SEED } from "../../e2e/dice.ts";
import { GOALS } from "../support/battleFixtures";
import { RecordingNavigator } from "../support/fixtures";

/** How long the guards go on whenever the band has stopped, before time stands still, in seconds. */
const WAITS = [0, 0.3, 1];
/** What fast and slow machines make of a frame, in seconds. */
const FRAMES = [0.017, 0.1, 0.33, 0.8];
/** Longer than the way there and back takes, with every stop, in seconds. */
const LONG_ENOUGH = 400;
/** `SEEDS=300 npx vitest run nobodyLooks` names every one up to there that would do, for when a change to the game has this one noticed. */
const TRIED = Number(process.env["SEEDS"] ?? 0);

/** Enough gold for the place that a relic has to have, which is built before anybody goes for one. */
const PLENTY = 1000;

/** The mission for the relic with everybody sent, as the browser test opens it by these dice. */
async function openMission(seed: number): Promise<TacticalBattle> {
  const store = new MemoryCampaignStore();
  composeGame({ view: new HeadlessStrategicView(), store, navigator: new RecordingNavigator(), random: new SeededRandom(SEED) }).start();
  const random = new SeededRandom(seed);
  const [pace] = PACES.toReversed();
  let opened: TacticalBattle | null = null;
  const board: BattleReportSource = {
    fight: (roster, encounter) => {
      opened = composeTactics({ roster, ...(encounter ? { encounter } : {}), view: { show: () => {} }, random, pace: () => pace!, finish: () => {} }).battle;
      opened.start();
      return new SimulatedBattle(LOOTING_HELL, new SeededRandom(1)).fight(roster, encounter);
    },
  };
  const { controller, session } = composeGame({ view: new HeadlessStrategicView(), store, navigator: new RecordingNavigator(), random, boardBattles: () => board });
  await controller.handle({ type: "grantFunds", amount: PLENTY });
  await controller.handle({ type: "raise", improvementId: "reliquary" });
  await controller.handle({ type: "chooseMission", missionId: "relic-procession" });
  for (const { id } of session.state.warband.fighters) await controller.handle({ type: "toggleMuster", fighterId: id });
  await controller.handle({ type: "fightOnBoard" });
  return opened ?? expect.fail("No battle was opened");
}

/** Has the band go where the sign says until the mission is won, setting off so long after each stop. Says how far it came. */
async function followSign(seed: number, wait: number, frame: number): Promise<string> {
  const battle = await openMission(seed);
  const order = (intent: TacticalIntent) => battle.handle(intent);
  let stoodFor = 0;
  for (let passed = 0; passed < LONG_ENOUGH; passed += frame) {
    const { phase, battle: { fighters } } = battle.state;
    if (phase !== "walking") return phase;
    const isOnTheWay = fighters.some(({ sideId, route }) => sideId === "south" && route.length > 0);
    stoodFor = isOnTheWay ? 0 : stoodFor + frame;
    if (stoodFor > wait) {
      stoodFor = 0;
      order({ type: "pickEverybody" });
      order({ type: "pointAtCell", at: goalSigns(battle.state, "south", new Set(), GOALS)[0]!.at });
    }
    battle.frame(frame);
  }
  return "walking";
}

const everyWay = WAITS.flatMap((wait) => FRAMES.map((frame) => ({ wait, frame })));

describe("the dice of the browser test in which a mission is won past its guards", () => {
  it.each(everyWay)("have nobody notice the band that stands about for $wait s at each stop, at $frame s a frame", async ({ wait, frame }) => {
    expect(await followSign(NOBODY_LOOKS, wait, frame)).toBe("over");
  });

  it.runIf(TRIED > 0)("could be others", { timeout: 3_600_000 }, async () => {
    const found: number[] = [];
    for (let seed = 1; seed <= TRIED; seed++) {
      let all = true;
      for (const { wait, frame } of everyWay) all &&= (await followSign(seed, wait, frame)) === "over";
      if (all) found.push(seed);
    }
    expect(found).toEqual([]);
  });
});
