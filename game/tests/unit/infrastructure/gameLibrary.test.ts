import { describe, expect, it, vi } from "vitest";
import { CloudGameLibrary, GameLibraryError, SAVE_VERSION } from "../../../src/infrastructure/storage/cloudGameLibrary";
import { LibraryCampaignStore } from "../../../src/infrastructure/storage/libraryCampaignStore";
import { MemoryGameLibrary } from "../support/memoryGameLibrary";
import { context, newCampaign, withFunds } from "../support/fixtures";

const state = newCampaign(context());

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
const bodyOf = (init: RequestInit) => JSON.parse(init.body as string) as { summary: unknown; state: { version: number; campaign: unknown } };

describe("games kept in the cloud", () => {
  it("creates a game with a summary for the list and the versioned campaign", async () => {
    const { library, asked } = site(json({ id: "g1" }, 201));
    expect(await library.create(state)).toBe("g1");
    expect(asked[0]?.init.method).toBe("POST");
    expect(asked[0]?.init.credentials).toBe("same-origin");
    expect(bodyOf(asked[0]?.init ?? {})).toEqual({
      summary: { warbandTypeId: state.warband.typeId, warbandName: state.warband.name, battlesPlayed: 0 },
      state: { version: SAVE_VERSION, campaign: state },
    });
  });

  it("lists games from their summaries, filling in what an odd summary lacks", async () => {
    const { library } = site(json({ games: [{ id: "g1", summary: { warbandTypeId: "mob", warbandName: "Mob", battlesPlayed: 2 }, createdAt: 1, updatedAt: 5 }, { id: "g2", summary: {}, createdAt: 1, updatedAt: 3 }] }));
    expect(await library.list()).toEqual([
      { id: "g1", warbandTypeId: "mob", warbandName: "Mob", battlesPlayed: 2, savedAt: 5 },
      { id: "g2", warbandTypeId: "", warbandName: "", battlesPlayed: 0, savedAt: 3 },
    ]);
  });

  it("loads a game's campaign, and nothing for a missing game or an older save", async () => {
    const { library, asked } = site(json({ state: { version: SAVE_VERSION, campaign: state } }), new Response(null, { status: 404 }), json({ state: { version: SAVE_VERSION + 1, campaign: state } }));
    expect(await library.load("a/b")).toEqual(state);
    expect(asked[0]?.address).toBe("/api/games/a%2Fb");
    expect(await library.load("missing")).toBeNull();
    expect(await library.load("older")).toBeNull();
  });

  it("saves in a request that outlives the page, and deletes", async () => {
    const { library, asked } = site(new Response(null, { status: 204 }), new Response(null, { status: 204 }));
    await library.save("g1", withFunds(state, 7));
    await library.remove("g1");
    expect(asked.map(({ init }) => init.method)).toEqual(["PUT", "DELETE"]);
    expect(asked[0]?.init.keepalive).toBe(true);
    expect(bodyOf(asked[0]?.init ?? {}).state.campaign).toEqual(withFunds(state, 7));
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
  it("starts from the loaded game and sends each save", async () => {
    const library = new MemoryGameLibrary();
    const store = new LibraryCampaignStore(library, "g1", state, vi.fn());
    expect(store.load()).toBe(state);
    store.save(withFunds(state, 1));
    await store.settled();
    expect(library.saves.map((save) => save.state.funds)).toEqual([1]);
    expect(store.load().funds).toBe(1);
  });

  it("sends only the latest of the saves made while one is on its way", async () => {
    const library = new MemoryGameLibrary();
    const store = new LibraryCampaignStore(library, "g1", state, vi.fn());
    store.save(withFunds(state, 1));
    store.save(withFunds(state, 2));
    store.save(withFunds(state, 3));
    await store.settled();
    expect(library.saves.map((save) => [save.id, save.state.funds])).toEqual([["g1", 1], ["g1", 3]]);
    store.save(withFunds(state, 4));
    await store.settled();
    expect(library.saves.map((save) => save.state.funds)).toEqual([1, 3, 4]);
  });

  it("reports a save that fails, and sends the next one all the same", async () => {
    const library = new MemoryGameLibrary();
    const onFailure = vi.fn();
    const store = new LibraryCampaignStore(library, "g1", state, onFailure);
    library.failing = true;
    store.save(withFunds(state, 1));
    await store.settled();
    expect(onFailure).toHaveBeenCalledTimes(1);
    library.failing = false;
    store.save(withFunds(state, 2));
    await store.settled();
    expect(library.saves.map((save) => save.state.funds)).toEqual([2]);
  });
});
