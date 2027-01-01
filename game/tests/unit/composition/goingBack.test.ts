import { describe, expect, it } from "vitest";
import type { ActionModel, HistoryModel, PastMomentModel } from "../../../src/application/view/viewModel";
import { composeGame } from "../../../src/composition/composeGame";
import type { BattleReadyRoster } from "../../../src/domain/contracts/battleReadyRoster";
import type { CampaignStep } from "../../../src/domain/chronicle";
import type { CampaignState } from "../../../src/domain/model/campaign";
import type { BattleReportSource } from "../../../src/domain/ports/battleReportSource";
import type { CampaignStore } from "../../../src/domain/ports/campaignStore";
import { SimulatedBattle } from "../../../src/infrastructure/battle/simulatedBattle";
import { SeededRandom } from "../../../src/infrastructure/random/seededRandom";
import { HeadlessStrategicView } from "../../../src/presentation/headless/headlessStrategicView";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { context, firstMission, NOW, RecordingNavigator, WITH_A_TENT } from "../support/fixtures";

/** Keeps a game with its steps, as they come back from the site: through JSON. */
class KeptGame implements CampaignStore {
  private saved: string | null = null;
  private readonly kept: string[] = [];

  load(): CampaignState | null {
    return this.saved === null ? null : (JSON.parse(this.saved) as CampaignState);
  }

  save(state: CampaignState, step: CampaignStep): void {
    this.saved = JSON.stringify(state);
    this.kept.push(JSON.stringify(step));
  }

  get all(): readonly CampaignStep[] {
    return this.kept.map((step) => JSON.parse(step) as CampaignStep);
  }

  steps(): Promise<readonly CampaignStep[]> {
    return Promise.resolve(this.all);
  }
}

/** An admin's game, opened from what was kept, with a battle on the board that notes who came and rolls the game's dice. */
function opened(kept = new KeptGame(), seed = 3) {
  const view = new HeadlessStrategicView();
  const random = new SeededRandom(seed);
  const fought: { readonly roster: BattleReadyRoster; readonly rolls: readonly number[] }[] = [];
  const quick = new SimulatedBattle(LOOTING_HELL, random);
  const board: BattleReportSource = {
    fight: (roster, encounter) => {
      fought.push({ roster, rolls: [random.next(), random.next()] });
      return quick.fight(roster, encounter);
    },
  };
  const game = composeGame({ theme: WITH_A_TENT, view, store: kept, navigator: new RecordingNavigator(), random, clock: { now: () => NOW }, boardBattles: () => board, isAdmin: true, steps: kept.all });
  game.start();
  const history = (): HistoryModel => view.last.history ?? expect.fail("No way back is offered");
  const { controller, session } = game;
  const does = (action: ActionModel | undefined) => controller.handle(action?.intent ?? expect.fail("It isn't offered"));
  const act = (moment: PastMomentModel | undefined) => does(moment?.actions[0]);
  /** Into a battle of the list again, the last unless told. */
  const fightAgain = (battle = 0) => does(history().battles[battle]?.actions.find(({ intent }) => intent.type === "fightAgain"));
  const muster = async () => {
    await controller.handle({ type: "chooseMission", missionId: firstMission(context(), session.state, "sunken-farm").id });
    // Those who went the last time are picked already.
    const { warband, musterSelection } = session.state;
    const team = warband.fighters.filter(({ condition }) => condition.kind === "ready").slice(0, 2);
    for (const { id } of team.filter(({ id }) => !musterSelection.includes(id))) await controller.handle({ type: "toggleMuster", fighterId: id });
  };
  const fight = async () => {
    await muster();
    await controller.handle({ type: "fightOnBoard" });
  };
  return { controller, session, view, history, act, fightAgain, muster, fight, fought, kept };
}

const played = ({ steps: _number, ...campaign }: CampaignState) => campaign;
const labels = (moments: readonly PastMomentModel[]) => moments.map(({ label }) => label);

describe("going back", () => {
  it("isn't offered without the game's steps, nor to a player who is no admin", async () => {
    for (const host of [{ isAdmin: true }, { steps: [] }]) {
      const view = new HeadlessStrategicView();
      const game = composeGame({ view, store: new KeptGame(), navigator: new RecordingNavigator(), random: new SeededRandom(1), ...host });
      game.start();
      const before = game.session.state;
      expect(view.last.history).toBeNull();
      await game.controller.handle({ type: "goBack", to: 1 });
      await game.controller.handle({ type: "fightAgain", step: 1 });
      expect(game.session.state).toBe(before);
    }
  });

  it("takes the player to a moment saved under a name as often as they like, even after the page was closed", async () => {
    const { controller, session, history, act, fight, kept } = opened();
    await controller.handle({ type: "hire", recruitId: "rioter" });
    await controller.handle({ type: "keepMoment", name: "  Seven of us " });
    const then = played(session.state);
    await fight();
    await controller.handle({ type: "enterCamp" });
    expect(labels(history().kept)).toEqual(["Seven of us"]);
    await act(history().kept[0]);
    expect(played(session.state)).toEqual(then);

    await controller.handle({ type: "raise", improvementId: "bonesetters-tent" });
    const later = opened(kept);
    expect(later.session.state.home.levels["bonesetters-tent"]).toBe(2);
    await later.act(later.history().kept[0]);
    expect(played(later.session.state)).toEqual(then);
  });

  it("refuses to save a moment without a name", async () => {
    const { controller, view, history } = opened();
    await controller.handle({ type: "keepMoment", name: "  " });
    expect(view.last.notice).not.toBeNull();
    expect(history().kept).toEqual([]);
  });

  it("loses nothing: what was played before going back can be gone back to as well", async () => {
    const { controller, session, history, act } = opened();
    await controller.handle({ type: "hire", recruitId: "rioter" });
    const bigger = played(session.state);
    await act(history().earlier.at(-1));
    expect(session.state.warband.fighters).toHaveLength(bigger.warband.fighters.length - 1);
    await act(history().earlier.find(({ label }) => label.startsWith("Hired")));
    expect(played(session.state)).toEqual(bigger);
  });

  it("tells every step but the last and those that go without saying, the latest first", async () => {
    const { controller, history, act, fight } = opened();
    expect(history().battles).toEqual([]);
    expect(history().keep.name).toBe("Before the first battle");
    await controller.handle({ type: "goTo", phase: "board" });
    await controller.handle({ type: "goTo", phase: "camp" });
    await controller.handle({ type: "grantFunds", amount: 100 });
    await controller.handle({ type: "raise", improvementId: "bonesetters-tent" });
    expect(labels(history().earlier)).toEqual(["Added 100 gold", "The beginning"]);
    await fight();
    expect(history().keep.name).toBe("After Plunder the sunken farm");
    expect(labels(history().earlier)).toEqual(["Set out: Plunder the sunken farm", "Bonesetter's Tent, level 2", "Added 100 gold", "The beginning"]);
    await controller.handle({ type: "enterCamp" });
    expect(history().keep.name).toBe("After 1 battle");
    await act(history().earlier.at(-1));
    await controller.handle({ type: "keepMoment", name: "Again" });
    expect(labels(history().earlier).slice(0, 3)).toEqual(["Went back to: The beginning", "Home, everyone paid", expect.stringMatching(/^(Won|Lost|Drew): Plunder the sunken farm$/)]);
    expect(history().earlier.every(({ at }) => at === NOW)).toBe(true);
  });
});

describe("a building torn down", () => {
  it("is a step like any other: told by its name, and gone back from, with the gold it brought", async () => {
    const { controller, history, act, session } = opened();
    await controller.handle({ type: "raise", improvementId: "bonesetters-tent" });
    const { home, funds } = session.state;
    await controller.handle({ type: "tearDown", improvementId: "bonesetters-tent" });
    expect(session.state.home).not.toEqual(home);
    await act(history().earlier[0]);
    expect(session.state).toMatchObject({ home, funds });
    expect(history().earlier[0]?.label).toBe("Bonesetter's Tent torn down");
  });
});

describe("statuses given in debug mode", () => {
  it("are a step like any other: told by all that befell the fighter, and gone back from, death too", async () => {
    const { controller, session, history, act } = opened();
    const { id: fighterId, name } = session.state.warband.fighters[1]!;
    const give = (...statusIds: string[]) => controller.handle({ type: "setStatuses", fighterId, statusIds });
    await give("lost-eye", "owed-wages");
    await give();
    await give("deep-wounds");
    const wounded = played(session.state);
    await give("deep-wounds", "dead");
    expect(session.state.warband.fighters.some(({ id }) => id === fighterId)).toBe(false);
    await give();
    await controller.handle({ type: "grantFunds", amount: 100 });
    const told = history().earlier.slice(0, -1);
    expect(told).toHaveLength(5);
    expect(told.every(({ label }) => label.startsWith(name))).toBe(true);
    expect(new Set(labels(told)).size).toBe(5);
    await act(told[2]);
    expect(played(session.state)).toEqual(wounded);
  });
});

describe("before a battle", () => {
  it("is gone back to for every battle there was, all the way to the beginning, with nothing saved", async () => {
    const { controller, session, history, act, muster } = opened();
    const beginning = played(session.state);
    expect(history().battles).toEqual([]);
    const befores = [];
    for (let battle = 0; battle < 3; battle += 1) {
      await controller.handle({ type: "grantFunds", amount: 100 });
      await muster();
      befores.unshift(played(session.state));
      await controller.handle({ type: "fight" });
      await controller.handle({ type: "enterCamp" });
    }
    const battles = history().battles;
    expect(battles).toHaveLength(4);
    expect(battles.map(({ outcome }) => outcome !== undefined)).toEqual([true, true, true, false]);
    for (const [index, state] of [...befores, beginning].entries()) {
      await act(battles[index]);
      expect(played(session.state)).toEqual(state);
    }
    // Going back isn't a battle, and loses none of them.
    expect(history().battles).toEqual(battles);
  });

  it("is told once for a battle fought again and again, as it went the last time, and for each fought anew", async () => {
    const { controller, history, act, fightAgain, fight } = opened();
    await fight();
    await controller.handle({ type: "enterCamp" });
    await fight();
    await fightAgain(1);
    await fightAgain(0);
    expect(history().battles).toHaveLength(3);
    const [again, other] = history().battles;
    expect(again!.step).toBeGreaterThan(other!.step);
    await act(again);
    await controller.handle({ type: "fight" });
    expect(history().battles).toHaveLength(4);
  });

  it("isn't told of the battles a game had before its steps were kept", async () => {
    const kept = new KeptGame();
    const { controller, session, fight } = opened(kept);
    await fight();
    await controller.handle({ type: "enterCamp" });
    const older = new KeptGame();
    older.load = () => JSON.parse(JSON.stringify(played(session.state))) as CampaignState;
    const { controller: later, history } = opened(older);
    await later.handle({ type: "grantFunds", amount: 100 });
    expect(history().battles).toHaveLength(1);
    expect(labels(history().battles)).not.toContain("The beginning");
  });
});

describe("the same battle again", () => {
  it("is fought with the same team and the same dice, as often as asked", async () => {
    const { controller, session, history, fightAgain, fight, fought } = opened();
    await fight();
    const first = played(session.state);
    await controller.handle({ type: "enterCamp" });
    await controller.handle({ type: "hire", recruitId: "rioter" });
    for (let time = 0; time < 2; time += 1) {
      await fightAgain();
      expect(played(session.state)).toEqual(first);
    }
    expect(fought).toHaveLength(3);
    expect(new Set(fought.map((battle) => JSON.stringify(battle))).size).toBe(1);
    expect(labels(history().earlier).filter((label) => label.startsWith("Went back"))).toEqual([]);
  });

  it("can be any battle joined, one left before its end too, after the page was closed", async () => {
    const first = opened();
    await first.fight();
    const later = opened(first.kept, 99);
    await later.fightAgain();
    expect(later.fought).toEqual(first.fought);
    await first.controller.handle({ type: "fightAgain", step: 1 });
    expect(first.fought).toHaveLength(1);
  });
});

describe("relics and missions done given in debug mode", () => {
  it("are a step like any other: told by what was given and taken away, and gone back from", async () => {
    const { controller, session, history, act } = opened();
    const set = (...milestoneIds: string[]) => controller.handle({ type: "setMilestones", milestoneIds });
    await set("relic toe-of-st-servatius", "mission sunken-farm");
    const given = played(session.state);
    await set("relic arm-of-st-christopher");
    await controller.handle({ type: "grantFunds", amount: 100 });
    const [taken, first] = history().earlier;
    for (const name of ["Toe of St. Servatius", "Arm of St. Christopher", "Plunder the sunken farm"]) expect(taken?.label).toContain(name);
    expect(first?.label).not.toContain("Arm of St. Christopher");
    await act(first);
    expect(played(session.state)).toEqual(given);
  });
});
