import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { boardLookIn } from "../../../src/composition/boardLooks";
import { composeOptions } from "../../../src/composition/composeOptions";
import { trialLooks } from "../../../src/composition/composeTrial";
import { GAME_LOOKS } from "../../../src/composition/gameLooks";
import { modelPath } from "../../../src/presentation/battle/modelCatalogue";

const PUBLIC = join(import.meta.dirname, "../../../public");

describe("the game's looks", () => {
  it("are ordinary 3D first, then pixel art in two sizes and once more with new fighters, then fighters that an AI drew, each with a picture for its card", () => {
    expect(GAME_LOOKS.map(({ id }) => id)).toEqual(["3d", "pixel-2", "pixel-3", "pixel-2-new", "drawn"]);
    for (const { id, picture } of GAME_LOOKS) expect(existsSync(join(PUBLIC, picture ?? "none")), id).toBe(true);
  });

  it("open a page in the one its address asks for, else in the one chosen last", () => {
    const openedAt = (search: string, last: string | null) => composeOptions({ read: (key) => (key === "look" ? last : null), write: () => undefined }, search).look.chosen.id;
    expect(openedAt("?game=7&look=pixel-2", "pixel-3")).toBe("pixel-2");
    expect(openedAt("?look=woodcut", "pixel-3")).toBe("pixel-3");
    expect(openedAt("", null)).toBe("3d");
  });

  it("open in ordinary 3D for whoever chose a look last that is there no more", () => {
    expect(composeOptions({ read: (key) => (key === "look" ? "pixel-4" : null), write: () => undefined }).look.chosen.id).toBe("3d");
  });

  it("each draw a battle too", () => {
    const { grimdark } = trialLooks({ read: () => Promise.reject(new Error("no such file")), modelUrl: modelPath }, { yaw: 0, metresHigh: 10 } as never);
    expect(GAME_LOOKS.map((look) => boardLookIn(grimdark, look).id)).toEqual(GAME_LOOKS.map(({ id }) => id));
    expect(() => boardLookIn(grimdark, { id: "woodcut" })).toThrow(Error);
  });
});
