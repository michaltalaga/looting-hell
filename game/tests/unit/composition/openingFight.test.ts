import { describe, expect, it } from "vitest";
import { createCampaign } from "../../../src/application/newCampaign";
import { openingFight } from "../../../src/application/queries";
import { composeGame } from "../../../src/composition/composeGame";
import type { BattleEncounter } from "../../../src/domain/contracts/battleEncounter";
import type { BattleReport } from "../../../src/domain/contracts/battleReport";
import type { CampaignState } from "../../../src/domain/model/campaign";
import { SeededRandom } from "../../../src/infrastructure/random/seededRandom";
import { MemoryCampaignStore } from "../../../src/infrastructure/storage/memoryCampaignStore";
import { HeadlessStrategicView } from "../../../src/presentation/headless/headlessStrategicView";
import { GATE_FIRST } from "../../../src/rules/starts/bandStarts";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { attempt, context, inPhase, mustered, RecordingNavigator, refusalOf, report, run } from "../support/fixtures";

const OPENING = LOOTING_HELL.opening!;
const ctx = context();
const newGame = () => createCampaign(ctx, LOOTING_HELL.warbandTypes[0]!.id, GATE_FIRST);

/** A game opened on a campaign, whose battles on the board end as the test says, one after another. */
function opened(saved: CampaignState) {
  const fights: { readonly encounter: BattleEncounter | undefined; readonly end: (as: BattleReport | Error) => Promise<void> }[] = [];
  const homes: string[] = [];
  const services = { view: new HeadlessStrategicView(), store: new MemoryCampaignStore(saved), random: new SeededRandom(9), navigator: new RecordingNavigator() };
  const game = composeGame({
    ...services,
    onBetweenFights: () => homes.push(game.session.state.phase),
    boardBattles: () => ({
      fight: (_roster, encounter) =>
        new Promise((resolve, reject) => {
          const end = async (as: BattleReport | Error) => {
            if (as instanceof Error) reject(as);
            else resolve(as);
            await new Promise((settled) => setTimeout(settled, 0));
          };
          fights.push({ encounter, end });
        }),
    }),
  });
  game.start();
  return { ...services, game, fights, homes };
}

describe("a new game", () => {
  it("begins with the fight for the gate of Hell, everybody in it and no camp", () => {
    const { view, fights, homes, game } = opened(newGame());
    expect(fights.map(({ encounter }) => encounter)).toEqual([expect.objectContaining({ name: OPENING.name, premise: OPENING.premise, untilWon: true, emptyHouses: true })]);
    expect(view.last.screen).toEqual({ kind: "opening", place: OPENING.name, premise: OPENING.premise });
    expect(view.last.busy).toBe(true);
    expect(game.session.state.musterSelection).toEqual(game.session.state.warband.fighters.map(({ id }) => id));
    expect(homes, "it isn't between fights").toEqual([]);
  });

  it("begins it again once lost, as if it had never been, until it is won", async () => {
    const { fights, game, store, homes } = opened(newGame());
    const before = game.session.state.warband;
    await fights[0]!.end(report(game.session.state, { winner: "them", takenOut: before.fighters.map(({ id }) => id) }));
    expect(fights).toHaveLength(2);
    expect(game.session.state.warband).toEqual(before);
    expect(openingFight(ctx, store.load()!)).toBe(ctx.theme.opening);
    await fights[1]!.end(report(game.session.state, { winner: "us" }));
    expect(fights).toHaveLength(2);
    expect(game.session.state.phase).toBe("aftermath");
    expect(homes).toEqual(["aftermath"]);
  });

  it("has its camp pitched once the gate is taken, and never offers that fight again", async () => {
    const { fights, game, view } = opened(newGame());
    await fights[0]!.end(report(game.session.state, { winner: "us" }));
    const { screen } = view.last;
    expect(screen).toMatchObject({ continue: { label: LOOTING_HELL.skin.firstCampLabel }, brought: OPENING.won });
    await game.controller.handle({ type: "enterCamp" });
    expect(view.last.screen.kind).toBe("camp");
    await game.controller.handle({ type: "goTo", phase: "board" });
    const board = view.last.screen;
    expect(board.kind === "board" && board.missions.map(({ missionId }) => missionId)).not.toContain(OPENING.id);
    expect(refusalOf(attempt(game.session.state, { type: "chooseMission", missionId: OPENING.id }, ctx))).toBeDefined();
    expect(fights).toHaveLength(1);
  });

  it("has everybody fit for the next mission, whoever fell before the gate", async () => {
    const { fights, game, view } = opened(newGame());
    const { fighters } = game.session.state.warband;
    await fights[0]!.end(report(game.session.state, { winner: "us", takenOut: fighters.map(({ id }) => id) }));
    const { screen } = view.last;
    expect(screen.kind === "aftermath" && screen.fallen.map(({ fate }) => fate)).toEqual(fighters.map(() => "recovered"));
    await game.controller.handle({ type: "enterCamp" });
    expect(game.session.state.warband.fighters.map(({ id, condition }) => [id, condition.kind])).toEqual(fighters.map(({ id }) => [id, "ready"]));
  });

  it("has nobody to pay for that fight as the camp is pitched, and says nothing of it, but for the next", async () => {
    const { fights, game, view } = opened(newGame());
    await fights[0]!.end(report(game.session.state, { winner: "us" }));
    const { funds } = game.session.state;
    expect(view.last.screen).toMatchObject({ kind: "aftermath", upkeepNote: null });
    await game.controller.handle({ type: "enterCamp" });
    const pitched = game.session.state;
    expect(pitched.funds).toBe(funds);
    expect(pitched.ledger.entries).toEqual([]);
    expect(pitched.warband.fighters.flatMap(({ owed = 0 }) => owed)).toEqual(pitched.warband.fighters.map(() => 0));

    const fought = run(mustered(ctx, pitched), { type: "recordBattle", report: report(pitched) }, ctx);
    expect(run(fought, { type: "enterCamp" }, ctx).ledger.entries.map(({ kind }) => kind)).toContain("wages");
  });

  it("opens on that fight again as the page is loaded anew", () => {
    const { store } = opened(newGame());
    expect(opened(store.load()!).fights).toHaveLength(1);
  });

  it("says so where the battle can't be fought, and doesn't try over and over", async () => {
    const { fights, view, homes } = opened(newGame());
    await fights[0]!.end(new Error("no board"));
    expect(fights).toHaveLength(1);
    expect(view.last.notice).not.toBeNull();
    expect(homes).toEqual([]);
  });

  it("has nowhere else to go before that fight is won", () => {
    for (const phase of ["camp", "board", "map"] as const) expect(refusalOf(attempt(newGame(), { type: "goTo", phase }, ctx))).toEqual({ code: "noHomeYet" });
  });
});

describe("a game that goes on", () => {
  it("opens in its camp, between fights", () => {
    const { fights, homes, view } = opened(inPhase(newGame(), "camp"));
    expect(fights).toHaveLength(0);
    expect(homes).toEqual(["camp"]);
    expect(view.last.screen.kind).toBe("camp");
  });
});
