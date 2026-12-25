import { describe, expect, it } from "vitest";
import { CAMP_STYLE_SETTING, campStylesToOpen } from "../../../src/composition/campChoice";
import { campLooks } from "../../../src/composition/campLooks";
import { campModelsAhead } from "../../../src/composition/campModelsAhead";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";

const unread = () => Promise.reject(new Error("no model is needed to say which"));

describe("a camp's models fetched ahead", () => {
  it("are those of the style the camp was last drawn in", () => {
    const leaderIn = (last: string | null) => campStylesToOpen("", { read: (key) => (key === CAMP_STYLE_SETTING ? last : null), write: () => undefined }, unread).chosen.looks.lookFor("mad-megs-mob").figureOf("leader")?.body;
    expect(leaderIn(null)).toBeDefined();
    expect([leaderIn("3d"), leaderIn("never-made")]).toEqual([leaderIn(null), leaderIn(null)]);
    expect(leaderIn("pixel-3")).not.toBe(leaderIn(null));
  });

  it("are the place's and the band's own, each once, and nobody else's", () => {
    const { warbandTypes } = LOOTING_HELL;
    const ahead = (id: string) => campModelsAhead(warbandTypes, campLooks(), id);
    const mob = ahead("mad-megs-mob");
    expect(new Set(mob).size).toBe(mob.length);
    expect(mob.some((model) => model.includes("gate-of-hell"))).toBe(true);
    expect(mob.some((model) => model.includes("rioter"))).toBe(true);
    expect(mob.some((model) => model.includes("halberdier"))).toBe(false);
    expect(ahead("landsknechts").some((model) => model.includes("halberdier"))).toBe(true);
    expect(ahead("gone")).toEqual([]);
  });
});
