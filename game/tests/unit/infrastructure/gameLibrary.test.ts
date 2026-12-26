import { describe, expect, it, vi } from "vitest";
import { CloudGameLibrary, GameLibraryError, SAVE_VERSION } from "../../../src/infrastructure/storage/cloudGameLibrary";
import { LibraryCampaignStore } from "../../../src/infrastructure/storage/libraryCampaignStore";
import { MemoryGameLibrary } from "../support/memoryGameLibrary";
import type { CampaignStep } from "../../../src/domain/chronicle";
import { GamePlayedElsewhere, summaryOf } from "../../../src/domain/ports/gameLibrary";
import { NOW, context, newCampaign, withFunds } from "../support/fixtures";

const state = newCampaign(context());
const step = (number: number, name = "a moment"): CampaignStep => ({ number, at: NOW, events: [{ type: "momentKept", name }] });

/** A site that answers each request with the next of the given responses, and keeps what it was asked. */
function site(...answers: (Response | Error)[]) {
  const asked: { address: string; init: RequestInit }[] = [];
  const fetch = vi.fn((address: string, init: RequestInit) => {
    asked.push({ address, init });
    const answer = answers.shift() ?? new Response(null, { status: 500 });
    return answer instanceof Error ? Promise.reject(answer) : Promise.resolve(answer);
  });
  return { library: new CloudGameLibrary(fetch), asked };
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const bodyOf = (init: RequestInit) => JSON.parse(init.body as string) as { summary: unknown; state: { version: number; campaign: unknown }; steps?: unknown };

describe("games kept in the cloud", () => {
  it("creates a game with a summary for the list and the versioned campaign", async () => {
    const { library, asked } = site(json({ id: "g1" }, 201));
    expect(await library.create(state)).toBe("g1");
    expect(asked[0]?.init.method).toBe("POST");
    expect(asked[0]?.init.credentials).toBe("same-origin");
    expect(bodyOf(asked[0]?.init ?? {})).toEqual({
      summary: { warbandTypeId: state.warband.typeId, warbandName: state.warband.name, battlesPlayed: 0, funds: state.funds, band: state.warband.fighters.map(({ name, recruitId }) => ({ name, recruitId, recovering: false, lastingInjuries: [] })) },
      state: { version: SAVE_VERSION, campaign: state },
    });
  });

  it("lists games from their summaries", async () => {
    const summary = { warbandTypeId: "mob", warbandName: "Mob", battlesPlayed: 2, funds: 70, band: [{ name: "Griet", recruitId: "leader", recovering: true }] };
    const { library, asked } = site(json({ games: [{ id: "g1", summary, createdAt: 1, updatedAt: 5 }] }));
    expect(await library.list()).toEqual([{ ...summary, id: "g1", savedAt: 5 }]);
    expect(asked).toHaveLength(1);
  });

  it("looks up whole a game listed before summaries told of its band, and lists it without where that fails too", async () => {
    const older = { warbandTypeId: state.warband.typeId, warbandName: "Mob", battlesPlayed: 0 };
    const listings = ["g1", "g2", "g3"].map((id) => ({ id, summary: id === "g3" ? {} : older, createdAt: 1, updatedAt: 5 }));
    const { library } = site(json({ games: listings }), json({ state: { version: SAVE_VERSION, campaign: state } }), json({ state: { version: SAVE_VERSION + 1, campaign: {} } }), new Error("offline"));
    expect(await library.list()).toEqual([
      { ...summaryOf(state), id: "g1", savedAt: 5 },
      { ...older, funds: null, band: [], id: "g2", savedAt: 5 },
      { warbandTypeId: "", warbandName: "", battlesPlayed: 0, funds: null, band: [], id: "g3", savedAt: 5 },
    ]);
  });

  it("loads a game's campaign, and nothing for a missing game or an older save", async () => {
    const { library, asked } = site(json({ state: { version: SAVE_VERSION, campaign: state } }), new Response(null, { status: 404 }), json({ state: { version: SAVE_VERSION + 1, campaign: state } }));
    expect(await library.load("a/b")).toEqual(state);
    expect(asked[0]?.address).toBe("/api/games/a%2Fb");
    expect(await library.load("missing")).toBeNull();
    expect(await library.load("older")).toBeNull();
  });

  it("saves with the new steps in a request that outlives the page, and deletes", async () => {
    const { library, asked } = site(new Response(null, { status: 204 }), new Response(null, { status: 204 }));
    await library.save("g1", withFunds(state, 7), [step(3)]);
    await library.remove("g1");
    expect(asked.map(({ init }) => init.method)).toEqual(["PUT", "DELETE"]);
    expect(asked[0]?.init.keepalive).toBe(true);
    expect(bodyOf(asked[0]?.init ?? {}).state.campaign).toEqual(withFunds(state, 7));
    expect(bodyOf(asked[0]?.init ?? {}).steps).toEqual([step(3)]);
  });

  it("sends a save too large to outlive the page as any request", async () => {
    const { library, asked } = site(new Response(null, { status: 204 }));
    await library.save("g1", state, [step(1, "x".repeat(70_000))]);
    expect(asked[0]?.init.keepalive).toBe(false);
  });

  it("tells a game played on elsewhere from a save that failed", async () => {
    const { library } = site(new Response(null, { status: 409 }), new Response(null, { status: 500 }));
    await expect(library.save("g1", state, [])).rejects.toBeInstanceOf(GamePlayedElsewhere);
    await expect(library.save("g1", state, [])).rejects.toMatchObject({ status: 500 });
  });

  it("fetches every step of a game", async () => {
    const { library, asked } = site(json({ steps: [step(1), step(2)] }));
    expect(await library.steps("a/b")).toEqual([step(1), step(2)]);
    expect(asked[0]?.address).toBe("/api/games/a%2Fb/steps");
  });

  it("fails with the store's refusal, or with no status when the store can't be reached", async () => {
    const refused = site(new Response(null, { status: 409 }), new Response(null, { status: 500 }));
    await expect(refused.library.create(state)).rejects.toMatchObject({ status: 409 });
    await expect(refused.library.load("g1")).rejects.toBeInstanceOf(GameLibraryError);
    const offline = site(new Error("offline"));
    await expect(offline.library.list()).rejects.toMatchObject({ status: null });
  });
});

describe("the campaign kept as one game of the library", () => {
  function opened() {
    const library = new MemoryGameLibrary();
    const troubles = { onFailure: vi.fn(), onPlayedElsewhere: vi.fn() };
    return { library, troubles, store: new LibraryCampaignStore(library, "g1", state, troubles) };
  }
  const sent = ({ saves }: MemoryGameLibrary) => saves.map((save) => [save.state.funds, save.steps]);

  it("starts from the loaded game and sends each save with its step", async () => {
    const { library, store } = opened();
    expect(store.load()).toBe(state);
    store.save(withFunds(state, 1), step(1));
    await store.settled();
    expect(sent(library)).toEqual([[1, [1]]]);
    expect(store.load().funds).toBe(1);
  });

  it("sends only the latest of the saves made while one is on its way, with the steps of them all", async () => {
    const { library, store } = opened();
    store.save(withFunds(state, 1), step(1));
    store.save(withFunds(state, 2), step(2));
    store.save(withFunds(state, 3), step(3));
    await store.settled();
    expect(sent(library)).toEqual([[1, [1]], [3, [2, 3]]]);
    store.save(withFunds(state, 4), step(4));
    await store.settled();
    expect(sent(library).at(-1)).toEqual([4, [4]]);
  });

  it("reports a save that fails, and sends its step again with the next", async () => {
    const { library, store, troubles } = opened();
    library.failing = true;
    store.save(withFunds(state, 1), step(1));
    await store.settled();
    expect(troubles.onFailure).toHaveBeenCalledTimes(1);
    library.failing = false;
    store.save(withFunds(state, 2), step(2));
    await store.settled();
    expect(sent(library)).toEqual([[2, [1, 2]]]);
    expect(troubles.onPlayedElsewhere).not.toHaveBeenCalled();
  });

  it("gives every step made: those the library has, one on its way, and one that failed to go through", async () => {
    const { library, store } = opened();
    store.save(withFunds(state, 1), step(1));
    store.save(withFunds(state, 2), step(2));
    expect((await store.steps()).map(({ number }) => number)).toEqual([1, 2]);
    library.failing = true;
    store.save(withFunds(state, 3), step(3));
    await store.settled();
    library.failing = false;
    expect((await store.steps()).map(({ number }) => number)).toEqual([1, 2, 3]);
  });

  it("sends what waits behind a save on its way as the page is left, and nothing that is sent already", async () => {
    const { library, store } = opened();
    store.save(withFunds(state, 1), step(1));
    store.leave();
    expect(sent(library)).toEqual([[1, [1]]]);
    store.save(withFunds(state, 2), step(2));
    store.leave();
    store.leave();
    expect(sent(library)).toEqual([[1, [1]], [2, [1, 2]]]);
    // The player may come back to the page as it was.
    store.save(withFunds(state, 3), step(3));
    await store.settled();
    expect(sent(library).slice(2)).toEqual([[3, [3]]]);
  });

  it("sends a step that failed to go through again as the page is left", async () => {
    const { library, store } = opened();
    library.failing = true;
    store.save(withFunds(state, 1), step(1));
    await store.settled();
    library.failing = false;
    store.leave();
    expect(sent(library)).toEqual([[1, [1]]]);
  });

  it("saves nothing more once the game has been played on elsewhere, and says so once", async () => {
    const { library, store, troubles } = opened();
    library.playedElsewhere = true;
    store.save(withFunds(state, 1), step(1));
    await store.settled();
    library.playedElsewhere = false;
    store.save(withFunds(state, 2), step(2));
    store.leave();
    await store.settled();
    expect(library.saves).toEqual([]);
    expect(troubles.onPlayedElsewhere).toHaveBeenCalledTimes(1);
    expect(troubles.onFailure).not.toHaveBeenCalled();
  });
});
