import { describe, expect, it } from "vitest";
import { KeyValueSettingStore } from "../../../src/infrastructure/storage/keyValueSettingStore";
import { SurelySavedLibrary } from "../../../src/infrastructure/storage/surelySavedLibrary";
import type { CampaignStep } from "../../../src/domain/chronicle";
import type { CampaignState } from "../../../src/domain/model/campaign";
import { GamePlayedElsewhere } from "../../../src/domain/ports/gameLibrary";
import { NOW, context, newCampaign, withFunds } from "../support/fixtures";
import { MemoryGameLibrary } from "../support/memoryGameLibrary";

const state = newCampaign(context());
const step = (number: number): CampaignStep => ({ number, at: NOW, events: [{ type: "momentKept", name: "a moment" }] });

/** Has a library keep a save only once it is told to, as one far away does. */
class FarLibrary extends MemoryGameLibrary {
  /** Lets the saves on their way arrive. */
  arrive: () => void = () => {};
  far = false;

  override async save(id: string, saved: CampaignState, steps: readonly CampaignStep[]): Promise<void> {
    if (this.far) {
      const { arrive } = this;
      await new Promise<void>((resolve) => this.arrive = () => (arrive(), resolve()));
    }
    return super.save(id, saved, steps);
  }
}

/** A tab with a library, and what makes its next page. */
function tab() {
  const written = new Map<string, string>();
  const settings = new KeyValueSettingStore({ getItem: (key) => written.get(key) ?? null, setItem: (key, value) => void written.set(key, value) }, "");
  const library = new FarLibrary();
  return { library, page: () => new SurelySavedLibrary(library, settings), sent: () => library.saves.map((save) => [save.id, save.state.funds, save.steps]) };
}

describe("a library that loses no save to a page that is left", () => {
  it("has the next page send again what the one before never heard to be saved, before it asks for anything", async () => {
    const { library, page, sent } = tab();
    library.far = true;
    void page().save("g1", withFunds(state, 7), [step(1), step(2)]);
    library.far = false;
    const next = page();
    expect((await next.load("g1"))?.funds).toBe(7);
    expect((await next.list()).map(({ funds }) => funds)).toEqual([7]);
    expect((await next.steps("g1")).map(({ number }) => number)).toEqual([1, 2]);
    expect(sent()).toEqual([["g1", 7, [1, 2]]]);
  });

  it("sends nothing again that was heard to be saved", async () => {
    const { page, sent } = tab();
    await page().save("g1", withFunds(state, 7), [step(1)]);
    await page().load("g1");
    expect(sent()).toHaveLength(1);
  });

  it("remembers the later of two saves on their way, though the earlier is heard to be through", async () => {
    const { library, page, sent } = tab();
    const left = page();
    library.far = true;
    const first = left.save("g1", withFunds(state, 1), [step(1)]);
    const { arrive } = library;
    void left.save("g1", withFunds(state, 2), [step(1), step(2)]);
    arrive();
    await first;
    library.far = false;
    expect((await page().load("g1"))?.funds).toBe(2);
    expect(sent()).toEqual([["g1", 1, [1]], ["g1", 2, [1, 2]]]);
  });

  it("tries again with each page while the library can't be reached", async () => {
    const { library, page } = tab();
    library.failing = true;
    await expect(page().save("g1", withFunds(state, 7), [step(1)])).rejects.toThrow();
    await expect(page().load("g1")).rejects.toThrow();
    library.failing = false;
    expect((await page().load("g1"))?.funds).toBe(7);
  });

  it("gives a save up once the game has been played on elsewhere", async () => {
    const { library, page, sent } = tab();
    library.playedElsewhere = true;
    await expect(page().save("g1", withFunds(state, 7), [step(1)])).rejects.toBeInstanceOf(GamePlayedElsewhere);
    library.playedElsewhere = false;
    expect(await page().load("g1")).toBeNull();
    expect(sent()).toEqual([]);
  });

  it("creates and removes games as the library does", async () => {
    const { page } = tab();
    const id = await page().create(state);
    expect(await page().list()).toHaveLength(1);
    await page().remove(id);
    expect(await page().list()).toEqual([]);
  });
});
