import { describe, expect, it } from "vitest";
import type { FighterFigure } from "../../../../src/presentation/battle/fighterFigure";
import { injured } from "../../../../src/presentation/battle/injuredFigure";

const WHOLE: FighterFigure = {
  body: "/hag.glb",
  show: ["hag", "hat"],
  tints: {},
  held: [],
  marks: { blinded: { adds: ["patch"], lostEye: 1 }, lamed: { adds: ["peg", "hag-on-one-leg"], drops: ["hag"] } },
};

describe("a figure with lasting injuries", () => {
  it("shows what its model has for each, in place of what is gone", () => {
    expect(injured(WHOLE, ["blinded"])).toMatchObject({ body: WHOLE.body, show: ["hag", "hat", "patch"], injuries: ["blinded"], lostEyes: [1] });
    expect(injured(WHOLE, ["lamed"])).toMatchObject({ show: ["hat", "peg", "hag-on-one-leg"], lostEyes: [] });
    expect(new Set(injured(WHOLE, ["lamed", "blinded"]).show)).toEqual(new Set(["hat", "patch", "peg", "hag-on-one-leg"]));
  });

  it("is the same one for the same injuries, whatever their order and however often it had them", () => {
    expect(injured(WHOLE, ["lamed", "blinded", "lamed"])).toBe(injured(WHOLE, ["blinded", "lamed"]));
    expect(injured(WHOLE, ["lamed"])).not.toBe(injured(WHOLE, ["blinded"]));
  });

  it("stays as it was without any that it can show", () => {
    expect(injured(WHOLE)).toBe(WHOLE);
    expect(injured(WHOLE, ["toothless"])).toBe(WHOLE);
    const { marks: _none, ...plain } = WHOLE;
    expect(injured(plain, ["blinded"])).toBe(plain);
  });
});
