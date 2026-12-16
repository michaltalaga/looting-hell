// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { BenchHud, readingsText } from "../../../../../src/presentation/battle/babylon/physics/bench/benchHud.ts";

const READINGS = { standing: 77, flyingRagdolls: 20, flyingPieces: 36, lying: 5, bodies: 276, physicsMs: 1.234, physicsPeakMs: 3.5, poseMs: 0.2, frameMs: 16.7 };

describe("BenchHud", () => {
  it("runs each button's action", () => {
    const root = document.createElement("div");
    const pressed: string[] = [];
    new BenchHud(root, { bomb: () => pressed.push("bomb"), carpetBomb: () => pressed.push("carpet"), copyNumbers: () => pressed.push("copy") });
    for (const button of root.querySelectorAll("button")) button.click();
    expect(pressed).toEqual(["bomb", "carpet", "copy"]);
  });

  it("shows every reading", () => {
    const root = document.createElement("div");
    const hud = new BenchHud(root, { bomb: () => {}, carpetBomb: () => {}, copyNumbers: () => {} });
    hud.show(READINGS);
    const shown = (key: string) => root.querySelector(`[data-reading="${key}"]`)!.textContent;
    expect(shown("standing")).toBe("77");
    expect(shown("flyingPieces")).toBe("36");
    expect(shown("physicsMs")).toContain("1.23");
    expect(shown("bodies")).toBe("276");
  });

  it("marks each tally with a drawn sigil, not a font's symbol", () => {
    const root = document.createElement("div");
    new BenchHud(root, { bomb: () => {}, carpetBomb: () => {}, copyNumbers: () => {} });
    const tallies = [...root.querySelectorAll(".bench-tally")];
    expect(tallies).toHaveLength(4);
    const shapes = tallies.map((tally) => tally.querySelector("svg path")?.getAttribute("d"));
    expect(new Set(shapes).size).toBe(4);
    for (const tally of tallies) expect(tally.textContent).toMatch(/^[\w\s]+$/);
  });
});

describe("readingsText", () => {
  it("puts every reading on one line", () => {
    const text = readingsText(READINGS);
    expect(text).not.toContain("\n");
    for (const value of ["77", "20", "36", "276", "1.23", "3.50", "16.7"]) expect(text).toContain(value);
  });
});
