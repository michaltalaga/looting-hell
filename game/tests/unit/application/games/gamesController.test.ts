import { describe, expect, it } from "vitest";
import type { CampaignContext } from "../../../../src/application/campaignContext";
import { GamesController } from "../../../../src/application/games/gamesController";
import { GUEST_NOTE, UNREACHABLE } from "../../../../src/application/games/gamesModel";
import { campaignTime } from "../../../../src/application/presenters/words";
import { openingFight } from "../../../../src/application/queries";
import type { GamesIntent, GamesScreenModel, GamesView, GamesViewModel } from "../../../../src/application/view/gamesView";
import type { BandStart } from "../../../../src/domain/rules/bandStart";
import { BAND_STARTS, GATE_FIRST, LATER_STARTS, LEADER_ONLY, READY_BAND } from "../../../../src/rules/starts/bandStarts";
import { DIVINE } from "../../../../src/themes/divine/divineTheme";
import { context, newCampaign, RecordingNavigator, run, withFunds } from "../../support/fixtures";
import { MemoryGameLibrary } from "../../support/memoryGameLibrary";

class FakeView implements GamesView {
  readonly models: GamesViewModel[] = [];
  listener: ((intent: GamesIntent) => void) | null = null;

  render(model: GamesViewModel): void {
    this.models.push(model);
  }

  onIntent(listener: (intent: GamesIntent) => void) {
    this.listener = listener;
    return () => {
      this.listener = null;
    };
  }

  get last(): GamesViewModel {
    const model = this.models.at(-1);
    if (!model) throw new Error("Nothing drawn");
    return model;
  }

  screen<K extends GamesScreenModel["kind"]>(kind: K): Extract<GamesScreenModel, { kind: K }> {
    const { screen } = this.last;
    if (screen.kind !== kind) throw new Error(`The screen is ${screen.kind}, not ${kind}`);
    return screen as Extract<GamesScreenModel, { kind: K }>;
  }
}

const NO_HEAD_START = { begin: () => undefined };
/** What a player who isn't an admin is offered. */
const USUAL_START = { usualStart: GATE_FIRST, laterStarts: LATER_STARTS, adminStarts: () => Promise.resolve([]) };

/** Waits for the promises a started controller set off (the list of games, who is signed in) to settle. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

async function started(options: { signedIn?: boolean; library?: MemoryGameLibrary; ctx?: CampaignContext; adminStarts?: () => Promise<readonly BandStart[]>; usualStart?: BandStart } = {}) {
  const view = new FakeView();
  const library = options.library ?? new MemoryGameLibrary();
  const navigator = new RecordingNavigator();
  const ctx = options.ctx ?? context();
  const controller = new GamesController({ view, library, navigator, account: { signedIn: () => Promise.resolve(options.signedIn ?? true) }, context: ctx, headStart: NO_HEAD_START, ...USUAL_START, ...(options.usualStart ? { usualStart: options.usualStart } : {}), ...(options.adminStarts ? { adminStarts: options.adminStarts } : {}) });
  const stop = controller.start();
  await settle();
  return { view, library, navigator, controller, stop, ctx };
}

describe("games screen", () => {
  it("waits for the list of games, then shows it, the one played last first", async () => {
    const library = new MemoryGameLibrary();
    const ctx = context();
    const older = await library.create(newCampaign(ctx));
    const played = run(newCampaign(ctx), { type: "raise", improvementId: "gaping-jaw" }, ctx);
    const newer = await library.create(played);
    const view = new FakeView();
    new GamesController({ view, library, navigator: new RecordingNavigator(), account: { signedIn: () => Promise.resolve(true) }, context: ctx, headStart: NO_HEAD_START, ...USUAL_START }).start();
    expect(view.last.screen.kind).toBe("loading");
    await settle();
    expect(view.screen("list").games.map((game) => game.gameId)).toEqual([newer, older]);
  });

  it("has the camp of the game played last got ready, and none for a player with no games", async () => {
    const begun: string[] = [];
    const arrive = async (library: MemoryGameLibrary) => {
      new GamesController({ view: new FakeView(), library, navigator: new RecordingNavigator(), account: { signedIn: () => Promise.resolve(true) }, context: context(), headStart: { begin: (warband) => begun.push(warband) }, ...USUAL_START }).start();
      await settle();
    };
    await arrive(new MemoryGameLibrary());
    expect(begun).toEqual([]);
    const library = new MemoryGameLibrary();
    const game = newCampaign(context());
    await library.create(game);
    await library.create({ ...game, warband: { ...game.warband, typeId: "landsknechts" } });
    await arrive(library);
    expect(begun).toEqual(["landsknechts"]);
  });

  it("describes each saved game: its warband, everybody in it, its gold, and how far it has come", async () => {
    const library = new MemoryGameLibrary();
    const ctx = context();
    const fresh = withFunds(newCampaign(ctx), 123);
    const { warband } = fresh;
    const [leader, ...others] = warband.fighters;
    await library.create(fresh);
    await library.create({ ...fresh, warband: { ...warband, battlesPlayed: 1, fighters: others.map((fighter, index) => (index === 0 ? { ...fighter, lastingInjuries: ["lost-eye"], leadsAs: leader?.recruitId ?? "", condition: { kind: "recovering", injuryId: "leg", battlesToMiss: 2 } } : fighter)) } });
    await library.create({ ...fresh, warband: { ...warband, battlesPlayed: 3, typeId: "gone" } });
    const { view } = await started({ library, ctx });
    const [gone, headless, first] = view.screen("list").games;
    expect(first?.warbandName).toBe(ctx.theme.warbandTypes[0]?.name);
    expect(first?.band.map(({ figure }) => figure.name)).toEqual(warband.fighters.map(({ name }) => name));
    expect(first?.band.filter(({ figure }) => figure.leader).map(({ recruitId }) => recruitId)).toEqual([leader?.recruitId]);
    expect(first?.band.some(({ recovering }) => recovering)).toBe(false);
    expect(first?.fundsLabel).toContain("123");
    expect([first, headless, gone].map((game) => game?.timeLabel)).toEqual([0, 1, 3].map(campaignTime));
    // Whoever took over from a dead leader leads, hurt or not.
    expect(headless?.band.map(({ figure, recovering }) => [figure.leader, recovering])).toEqual(others.map((_, index) => [index === 0, index === 0]));
    expect(headless?.band[0]?.lastingInjuries).toEqual(["lost-eye"]);
    expect(gone?.band).toEqual([]);
  });

  it("tells no gold of a game too old to be read", async () => {
    const library = new MemoryGameLibrary();
    library.list = () => Promise.resolve([{ id: "old", warbandTypeId: "mad-megs-mob", warbandName: "Mad Meg's mob", battlesPlayed: 2, funds: null, band: [], savedAt: 1 }]);
    const { view } = await started({ library });
    expect(view.screen("list").games.map(({ fundsLabel, band }) => [fundsLabel, band])).toEqual([[null, []]]);
  });

  it("asks a guest to sign in to keep their games, and opens the account page when they do", async () => {
    const guest = await started({ signedIn: false });
    expect(guest.view.screen("list").guestNote).toBe(GUEST_NOTE);
    guest.view.listener?.({ type: "signIn" });
    expect(guest.navigator.opened).toEqual([{ page: "account", query: undefined }]);
    const player = await started({ signedIn: true });
    expect(player.view.screen("list").guestNote).toBeNull();
  });

  it("continues a game in its camp", async () => {
    const library = new MemoryGameLibrary();
    const id = await library.create(newCampaign(context()));
    const { controller, navigator } = await started({ library });
    await controller.handle({ type: "continue", gameId: id });
    expect(navigator.opened).toEqual([{ page: "camp", query: { game: id } }]);
  });

  it("starts a new game with the warband chosen and opens its camp", async () => {
    const { controller, view, library, navigator, ctx } = await started();
    await controller.handle({ type: "newGame" });
    const choices = view.screen("choose").warbands;
    expect(choices.map((choice) => choice.warbandTypeId)).toEqual(ctx.theme.warbandTypes.map((type) => type.id));
    const second = ctx.theme.warbandTypes[1];
    if (!second) throw new Error("The theme needs two warbands");
    await controller.handle({ type: "pick", warbandTypeId: second.id });
    const [created] = [...library.games];
    expect(created?.[1].warband.typeId).toBe(second.id);
    expect(navigator.opened).toEqual([{ page: "camp", query: { game: created?.[0] } }]);
    expect(view.last.busy).toBe(true);
  });

  it("lets an admin choose how the band starts, shows who then goes, and starts the game so", async () => {
    const { controller, view, library } = await started({ adminStarts: () => Promise.resolve(BAND_STARTS) });
    await controller.handle({ type: "newGame" });
    const usual = view.screen("choose");
    expect(usual.starts?.choices.filter((choice) => choice.chosen).map((choice) => choice.id)).toEqual([GATE_FIRST.id]);
    expect(usual.starts?.forAdmin).toBe(true);
    await controller.handle({ type: "chooseStart", startId: LEADER_ONLY.id });
    const { starts, warbands: [band] } = view.screen("choose");
    expect(starts?.choices.filter((choice) => choice.chosen).map((choice) => choice.id)).toEqual([LEADER_ONLY.id]);
    expect(starts?.note).not.toBe(usual.starts?.note);
    expect(band?.band.map(({ figure }) => figure.leader)).toEqual([true]);
    expect(band?.fundsLabel).not.toBe(usual.warbands[0]?.fundsLabel);
    await controller.handle({ type: "pick", warbandTypeId: band?.warbandTypeId ?? "" });
    expect([...library.games.values()].map((game) => game.warband.fighters.length)).toEqual([1]);
  });

  it("shows the warbands before it is known what may be chosen, and offers the choice once it is", async () => {
    let answer = (_starts: readonly BandStart[]) => {};
    const { controller, view } = await started({ adminStarts: () => new Promise((resolve) => (answer = resolve)) });
    await controller.handle({ type: "newGame" });
    const { starts, warbands } = view.screen("choose");
    expect(starts).toBeNull();
    answer(BAND_STARTS);
    await settle();
    expect(view.screen("choose").starts?.choices).toHaveLength(BAND_STARTS.length);
    expect(view.screen("choose").warbands).toEqual(warbands);
  });

  it("asks nothing about the start of the first game, which begins with the fight for the gate", async () => {
    const { controller, view, library, ctx } = await started();
    await controller.handle({ type: "newGame" });
    expect(view.screen("choose").starts).toBeNull();
    await controller.handle({ type: "pick", warbandTypeId: ctx.theme.warbandTypes[0]?.id ?? "" });
    expect([...library.games.values()].map((game) => openingFight(ctx, game))).toEqual([ctx.theme.opening]);
  });

  it("offers a player who has a game already to go straight to camp, and starts the next one so", async () => {
    const library = new MemoryGameLibrary();
    const ctx = context();
    await library.create(newCampaign(ctx));
    const { controller, view } = await started({ library, ctx });
    await controller.handle({ type: "newGame" });
    const { starts } = view.screen("choose");
    expect(starts?.forAdmin).toBe(false);
    expect(starts?.choices.map(({ id, chosen }) => [id, chosen])).toEqual([[GATE_FIRST.id, true], [READY_BAND.id, false]]);
    await controller.handle({ type: "chooseStart", startId: READY_BAND.id });
    await controller.handle({ type: "pick", warbandTypeId: ctx.theme.warbandTypes[0]?.id ?? "" });
    expect([...library.games.values()].map(({ phase }) => phase)).toEqual(["camp", "camp"]);
  });

  it("starts bands otherwise where that is the usual way, though it is offered to nobody", async () => {
    const { controller, view, library, ctx } = await started({ usualStart: LEADER_ONLY });
    await controller.handle({ type: "newGame" });
    expect(view.screen("choose").starts).toBeNull();
    await controller.handle({ type: "pick", warbandTypeId: ctx.theme.warbandTypes[0]?.id ?? "" });
    expect([...library.games.values()].map((game) => game.warband.fighters.length)).toEqual([1]);
  });

  it("goes back from the warbands to the list, and from the list to the title screen", async () => {
    const { controller, view, navigator } = await started();
    await controller.handle({ type: "newGame" });
    await controller.handle({ type: "back" });
    expect(view.last.screen.kind).toBe("list");
    await controller.handle({ type: "back" });
    expect(navigator.opened).toEqual([{ page: "title", query: undefined }]);
  });

  it("deletes a game only once the player confirms", async () => {
    const library = new MemoryGameLibrary();
    const kept = await library.create(newCampaign(context()));
    const doomed = await library.create(newCampaign(context()));
    const { controller, view } = await started({ library });
    await controller.handle({ type: "askDelete", gameId: doomed });
    expect(view.screen("list").games.map((game) => [game.gameId, game.confirmingDelete])).toEqual([[doomed, true], [kept, false]]);
    await controller.handle({ type: "keep" });
    expect(view.screen("list").games.some((game) => game.confirmingDelete)).toBe(false);
    expect(library.games.has(doomed)).toBe(true);

    await controller.handle({ type: "askDelete", gameId: doomed });
    await controller.handle({ type: "delete", gameId: doomed });
    expect(library.games.has(doomed)).toBe(false);
    expect(view.screen("list").games.map((game) => game.gameId)).toEqual([kept]);
  });

  it("says when the games can't be reached, and tries again when asked", async () => {
    const library = new MemoryGameLibrary();
    library.failing = true;
    const { controller, view } = await started({ library });
    expect(view.screen("failed").message).toBe(UNREACHABLE);
    library.failing = false;
    await controller.handle({ type: "retry" });
    expect(view.last.screen.kind).toBe("list");
  });

  it("keeps the screen as it was when a new game or a deletion fails, and says so until the next action", async () => {
    const library = new MemoryGameLibrary();
    const id = await library.create(newCampaign(context()));
    const { controller, view, navigator } = await started({ library });
    library.failing = true;
    await controller.handle({ type: "askDelete", gameId: id });
    await controller.handle({ type: "delete", gameId: id });
    expect(view.last.notice).not.toBeNull();
    expect(view.screen("list").games).toHaveLength(1);
    await controller.handle({ type: "newGame" });
    expect(view.last.notice).toBeNull();
    await controller.handle({ type: "pick", warbandTypeId: context().theme.warbandTypes[0]?.id ?? "" });
    expect(view.last.notice).not.toBeNull();
    expect(view.last.busy).toBe(false);
    expect(view.last.screen.kind).toBe("choose");
    expect(navigator.opened).toEqual([]);
  });

  it("takes no input while it waits for the store", async () => {
    let finish = () => {};
    const library = new MemoryGameLibrary();
    const id = await library.create(newCampaign(context()));
    const { controller, navigator } = await started({ library });
    library.remove = () => new Promise((resolve) => (finish = resolve));
    const deleting = controller.handle({ type: "delete", gameId: id });
    await controller.handle({ type: "continue", gameId: id });
    expect(navigator.opened).toEqual([]);
    finish();
    await deleting;
  });

  it("offers every warband of the theme with its starting fighters, roster and abilities", async () => {
    const { controller, view, ctx } = await started({ ctx: context(DIVINE) });
    await controller.handle({ type: "newGame" });
    const [choice] = view.screen("choose").warbands;
    const type = ctx.theme.warbandTypes[0];
    expect(choice?.name).toBe(type?.name);
    expect(choice?.band).toHaveLength(type?.startingRoster.length ?? -1);
    expect(choice?.abilities.length).toBe(type?.abilities.length);
    expect(choice?.chooseLabel).toContain(type?.name);
  });

  it("keeps to the warbands when the list of games arrives after the player chose a new game", async () => {
    const view = new FakeView();
    const controller = new GamesController({ view, library: new MemoryGameLibrary(), navigator: new RecordingNavigator(), account: { signedIn: () => Promise.resolve(true) }, context: context(), headStart: NO_HEAD_START, ...USUAL_START });
    controller.start();
    await controller.handle({ type: "newGame" });
    await settle();
    expect(view.last.screen.kind).toBe("choose");
  });

  it("stops listening when stopped", async () => {
    const { view, stop } = await started();
    stop();
    expect(view.listener).toBeNull();
  });
});
