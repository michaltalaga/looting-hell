import { describe, expect, it } from "vitest";
import { ailsShown } from "../../../../../src/application/battle/tactics/picture/ailsShown";
import type { Ailment } from "../../../../../src/domain/battle/ailments";
import { fighterOf } from "../../../support/battleFixtures";

const AILMENTS: readonly Ailment[] = [{ kind: "stunned", rounds: 1, by: "x" }, { kind: "bleeding", rounds: 3, amount: 2, by: "x" }, { kind: "lamed", rounds: 1, amount: 0.5, by: "x" }, { kind: "numb", rounds: 1, amount: 2, by: "x" }];

describe("what is wrong with a fighter, as shown over their head", () => {
  it("is each thing a blow has left them with, by a name and what it does, and a weapon that isn't loaded", () => {
    const shown = ailsShown(fighterOf("a", "south", { ails: AILMENTS, unloaded: ["gun"] }));
    expect(shown.map(({ kind }) => kind)).toEqual(["stunned", "bleeding", "lamed", "numb", "unloaded"]);
    for (const { name, tells } of shown) expect([name, tells].join()).toMatch(/\w,\w/u);
    expect(shown[1]?.tells).toMatch(/2 HP.*3 times/u);
    expect(shown[2]?.tells).toContain("50%");
    expect(shown[3]?.tells).toContain("20%");
  });

  it("is nothing for whoever is well, nor for one who has only just come to", () => {
    expect(ailsShown(fighterOf("a", "south"))).toEqual([]);
    expect(ailsShown(fighterOf("a", "south", { ails: [{ kind: "steady", rounds: 1, by: "x" }] }))).toEqual([]);
  });
});
