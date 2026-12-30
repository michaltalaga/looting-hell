import { describe, expect, it } from "vitest";
import { campLooks } from "../../../src/composition/campLooks";
import { campModelsAhead } from "../../../src/composition/campModelsAhead";
import { campStyles } from "../../../src/composition/campStyles";
import { composeOptions } from "../../../src/composition/composeOptions";
import { FIGURE_SETS } from "../../../src/composition/figureSets";
import { GAME_LOOKS } from "../../../src/composition/gameLooks";
import { CampStyles } from "../../../src/presentation/camp/campStyles";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";

const unread = () => Promise.reject(new Error("no model is needed to say which"));

describe("a camp's models fetched ahead", () => {
  it("are those of the look the game was left in", () => {
    const leaderIn = (last: string | null) => new CampStyles(campStyles({ read: unread }), composeOptions({ read: () => last, write: () => undefined }).look).chosen.looks.lookFor("mad-megs-mob").figureOf({ recruitId: "leader" })?.body;
    expect(leaderIn(null)).toBeDefined();
    for (const { id, figures } of GAME_LOOKS) expect(leaderIn(id)).toBe(campLooks(FIGURE_SETS[figures]).lookFor("mad-megs-mob").figureOf({ recruitId: "leader" })?.body);
  });

  it("are the place's and the band's own, each once, and nobody else's", () => {
    const { warbandTypes } = LOOTING_HELL;
    const ahead = (id: string) => campModelsAhead(warbandTypes, campLooks(), id);
    const mob = ahead("mad-megs-mob");
    expect(new Set(mob).size).toBe(mob.length);
    expect(mob.some((model) => model.includes("gate-of-hell"))).toBe(true);
    expect(mob.some((model) => model.includes("rioter"))).toBe(true);
    expect(mob.some((model) => model.includes("halberdier"))).toBe(false);
    // The villagers who are there whatever was built, and none who keep a building.
    expect(mob.some((model) => model.includes("undertaker"))).toBe(true);
    expect(mob.some((model) => model.includes("smith"))).toBe(false);
    expect(ahead("landsknechts").some((model) => model.includes("halberdier"))).toBe(true);
    expect(ahead("gone")).toEqual([]);
  });
});
