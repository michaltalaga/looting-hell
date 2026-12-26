import { describe, expect, it } from "vitest";
import { FIGURE_BUILDS, warbandOf } from "../../../src/themes/lootingHell/figures";
import type { WarbandFile } from "../../../src/themes/lootingHell/figures";
import { LANDSKNECHTS } from "../../../src/themes/lootingHell/landsknechts";
import { MAD_MEGS_MOB } from "../../../src/themes/lootingHell/madMegsMob";

describe("the dressed figures a warband's file holds", () => {
  it("are known to the game by their ids alone, and a fighter type may have none", () => {
    const [dressed, bare] = MAD_MEGS_MOB.recruits;
    const { figure: _dressed, ...first } = dressed!;
    const { figure: _bare, ...second } = bare!;
    const file: WarbandFile = { ...MAD_MEGS_MOB, recruits: [{ ...first, figure: { id: "drummer", body: { build: "man" } } }, second] };
    expect(warbandOf(file).recruits.map(({ id, figure }) => [id, figure])).toEqual([[first.id, "drummer"], [second.id, null]]);
  });

  it("are a creature's models where the fighter is a creature, whatever its figure is called", () => {
    const [first] = MAD_MEGS_MOB.recruits;
    const file: WarbandFile = { ...MAD_MEGS_MOB, recruits: [{ ...first!, figure: { id: "rex", body: { build: "hellhound" } } }] };
    expect(warbandOf(file).recruits.map(({ figure }) => figure)).toEqual(["hellhound"]);
  });

  it("each say which body they stand on, a skeleton that foes field among them", () => {
    for (const { figure } of [...MAD_MEGS_MOB.recruits, ...LANDSKNECHTS.recruits]) expect(FIGURE_BUILDS.get(figure!)).toMatch(/^(woman|man)$/);
    expect(FIGURE_BUILDS.get("nailed-skeleton")).toBe("skeleton");
    expect(FIGURE_BUILDS.get("undertaker")).toBe("man");
  });
});
