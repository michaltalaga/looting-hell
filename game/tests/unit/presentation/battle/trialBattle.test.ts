// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import type { BoardStage } from "../../../../src/presentation/battle/boardStage";
import { bandSizePicker } from "../../../../src/presentation/battle/tactics/bandSizePicker";
import { lookAtBand } from "../../../../src/presentation/battle/tactics/openingView";

describe("the trial battle's page", () => {
  it("links to the battle in each size and marks the one being fought", () => {
    const links = [...bandSizePicker([6, 12], 12).querySelectorAll("a")];
    expect(links.map((link) => link.getAttribute("href"))).toEqual(["?fighters=6", "?fighters=12"]);
    expect(links.map((link) => link.getAttribute("aria-current"))).toEqual([null, "page"]);
  });

  it("opens on the band at the near edge, closer on a wide screen than on an upright one", () => {
    const moves = (width: number, height: number) => {
      const made = { forward: 0, zoom: 0 };
      lookAtBand({ pan: (_right: number, forward: number) => (made.forward += forward), zoom: (steps: number) => (made.zoom += steps) } as unknown as BoardStage, width, height);
      return made;
    };
    const [wide, upright] = [moves(1280, 800), moves(412, 839)];
    expect(wide.forward).toBeLessThan(0);
    expect(upright.forward).toBe(wide.forward);
    expect(upright.zoom).toBeGreaterThan(0);
    expect(wide.zoom).toBeGreaterThan(upright.zoom);
  });
});
