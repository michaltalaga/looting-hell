import { describe, expect, it } from "vitest";
import type { GamesIntent, GamesView, GamesViewModel } from "../../../src/application/games/gamesView";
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
  random: new SeededRandom(3),
  ...(theme ? { theme } : {}),
});

describe("games screen's composition root", () => {
  it("offers a choice of how the band starts only to a player who may choose", async () => {
    for (const [choosesStart, offered] of [[true, true], [false, false]] as const) {
      const services = { ...host(), choosesStart };
      const games = composeGames(services);
      games.start();
      await games.handle({ type: "newGame" });
      const screen = services.view.last?.screen;
      expect(screen?.kind === "choose" && screen.starts !== null).toBe(offered);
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
