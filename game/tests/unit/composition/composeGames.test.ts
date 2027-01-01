import { describe, expect, it } from "vitest";
import type { GamesIntent, GamesView, GamesViewModel } from "../../../src/application/view/gamesView";
import { composeGames } from "../../../src/composition/composeGames";
import { SeededRandom } from "../../../src/infrastructure/random/seededRandom";
import { DIVINE } from "../../../src/themes/divine/divineTheme";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { RecordingNavigator } from "../support/fixtures";
import { MemoryGameLibrary } from "../support/memoryGameLibrary";

class LastModelView implements GamesView {
  last: GamesViewModel | null = null;
  render(model: GamesViewModel): void {
    this.last = model;
  }
  onIntent(_listener: (intent: GamesIntent) => void) {
    return () => {};
  }
}

const host = (theme?: typeof DIVINE) => ({
  view: new LastModelView(),
  library: new MemoryGameLibrary(),
  navigator: new RecordingNavigator(),
  account: { signedIn: () => Promise.resolve(false) },
  admin: { isAdmin: () => Promise.resolve(false) },
  random: new SeededRandom(3),
  ...(theme ? { theme } : {}),
});

describe("games screen's composition root", () => {
  it("offers a choice of how the band starts only to an admin", async () => {
    for (const admin of [true, false]) {
      const services = { ...host(), admin: { isAdmin: () => Promise.resolve(admin) } };
      const games = composeGames(services);
      games.start();
      await games.handle({ type: "newGame" });
      const offered = () => services.view.last?.screen.kind === "choose" && services.view.last.screen.starts !== null;
      await expect.poll(offered).toBe(admin);
    }
  });

  it("starts a band with the fight for the gate of Hell, unless the page's address says otherwise", async () => {
    for (const [start, phase] of [[null, "muster"], ["nonsense", "muster"], ["ready", "camp"]] as const) {
      const services = { ...host(), start };
      const games = composeGames(services);
      games.start();
      await games.handle({ type: "pick", warbandTypeId: "mad-megs-mob" });
      await expect.poll(() => [...services.library.games.values()].map(({ phase: at }) => at), { message: String(start) }).toEqual([phase]);
    }
  });

  it("starts a later game too the way the page's address says, for a player who may not choose it", async () => {
    const { library } = host();
    for (const phases of [["camp"], ["camp", "camp"]]) {
      const games = composeGames({ ...host(), library, start: "grown" });
      games.start();
      await games.handle({ type: "newGame" });
      await games.handle({ type: "pick", warbandTypeId: "mad-megs-mob" });
      expect([...library.games.values()].map(({ phase }) => phase)).toEqual(phases);
    }
  });

  it("offers the looting Hell warbands by default, and another theme's when given", async () => {
    for (const [services, theme] of [[host(), LOOTING_HELL], [host(DIVINE), DIVINE]] as const) {
      const games = composeGames(services);
      games.start();
      await games.handle({ type: "newGame" });
      const screen = services.view.last?.screen;
      expect(screen?.kind === "choose" && screen.warbands.map((warband) => warband.warbandTypeId)).toEqual(theme.warbandTypes.map((type) => type.id));
    }
  });
});
