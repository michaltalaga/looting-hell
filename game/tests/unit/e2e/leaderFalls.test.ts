import { describe, expect, it } from "vitest";
import { MILESTONES } from "../../../src/application/debug/milestones";
import { composeGame } from "../../../src/composition/composeGame";
import type { CampaignState } from "../../../src/domain/model/campaign";
import { WRONG_PATIENT } from "../../../src/domain/model/mixUp";
import { swappedIn } from "../../../src/domain/model/warband";
import { SeededRandom } from "../../../src/infrastructure/random/seededRandom";
import { MemoryCampaignStore } from "../../../src/infrastructure/storage/memoryCampaignStore";
import { HeadlessStrategicView } from "../../../src/presentation/headless/headlessStrategicView";
import { LEADER_FALLS, SEED } from "../../e2e/dice.ts";
import { RecordingNavigator, context, newCampaign } from "../support/fixtures";

/** `SEEDS=2000 npx vitest run leaderFalls` names every one up to there that would do, for when a change to the game has this battle go otherwise. */
const TRIED = Number(process.env["SEEDS"] ?? 0);

/** Switches on, as an admin does, that the bearers bring home the wrong patient. */
const DEVIL_BROUGHT = [`drollery ${WRONG_PATIENT}`];

/** What the player is told after a battle, as far as the browser tests ask for it. */
interface Told {
  readonly died: readonly string[];
  readonly laidUp: readonly { readonly name: string; readonly told: string }[];
  /** Whoever leads the band in a dead leader's place. */
  readonly heir: string | undefined;
  readonly fell: number;
  /** Whoever the bearers left in hell, a devil in their bed. */
  readonly mixedUp: string | undefined;
}

/** The switches that are on already, such as who has turned up in the camp. */
const reached = (state: CampaignState): readonly string[] => MILESTONES.flatMap(({ of }) => of(state, context())).filter((milestone) => milestone.isOn(state)).map(({ id }) => id);

/** The first quick battle of the whole band by these dice, as the browser tests fight it, with what an admin has switched on. */
async function firstBattle(seed: number, milestoneIds: readonly string[] = []): Promise<Told> {
  const store = new MemoryCampaignStore(newCampaign(context(undefined, new SeededRandom(SEED))));
  const view = new HeadlessStrategicView();
  const game = composeGame({ view, store, navigator: new RecordingNavigator(), random: new SeededRandom(seed) });
  const { controller, session } = game;
  game.start();
  if (milestoneIds.length > 0) await controller.handle({ type: "setMilestones", milestoneIds: [...reached(session.state), ...milestoneIds] });
  await controller.handle({ type: "chooseMission", missionId: "sunken-farm" });
  for (const { id } of session.state.warband.fighters) await controller.handle({ type: "toggleMuster", fighterId: id });
  await controller.handle({ type: "fight" });
  const { screen } = view.last;
  if (screen.kind !== "aftermath") return expect.fail(`The battle left the player at "${screen.kind}"`);
  const { fallen } = screen;
  return {
    died: fallen.filter(({ fate }) => fate === "dead").map(({ name }) => name),
    laidUp: fallen.filter(({ fate }) => fate === "wounded").map(({ name, consequence }) => ({ name, told: consequence })),
    heir: session.state.warband.fighters.find(({ leadsAs }) => leadsAs !== undefined)?.name,
    fell: fallen.length,
    mixedUp: swappedIn(session.state.warband)?.name,
  };
}

/** Whether other dice would do as well: three fall, the leader dies, two are laid up, and another one leads. */
const wouldDo = ({ died, laidUp, heir, fell }: Told) => fell === 3 && died.join() === LEADER_FALLS.leader && heir !== undefined && laidUp.length === 2 && laidUp.every(({ name }) => name !== heir);

describe("the dice of the browser tests in which the leader falls", () => {
  it("have the leader dead, two laid up and somebody else in the lead", async () => {
    const { leader, laidUp, heir } = LEADER_FALLS;
    expect(await firstBattle(LEADER_FALLS.seed)).toEqual({ died: [leader], laidUp, heir, fell: 3, mixedUp: undefined });
  });

  it("have a devil brought home for one of those laid up, once that is switched on", async () => {
    const { mixedUp } = await firstBattle(LEADER_FALLS.seed, DEVIL_BROUGHT);
    expect(LEADER_FALLS.laidUp.map(({ name }) => name as string)).toContain(mixedUp);
  });

  it.runIf(TRIED > 0)("could be others", { timeout: 3_600_000 }, async () => {
    const found: { readonly seed: number; readonly told: Told }[] = [];
    for (let seed = 1; seed <= TRIED; seed++) {
      const told = await firstBattle(seed);
      if (wouldDo(told) && (await firstBattle(seed, DEVIL_BROUGHT)).mixedUp !== undefined) found.push({ seed, told });
    }
    expect(found, "those that would do").toEqual([]);
  });
});
