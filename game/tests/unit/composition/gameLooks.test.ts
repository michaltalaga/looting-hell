import { describe, expect, it } from "vitest";
import { boardLookIn } from "../../../src/composition/boardLooks";
import { composeOptions } from "../../../src/composition/composeOptions";
import { looksByMood } from "../../../src/composition/looksByMood";
import { GAME_LOOKS } from "../../../src/composition/gameLooks";
import { modelPath } from "../../../src/presentation/battle/modelCatalogue";

/** The look a page opens in with this in its address, for a player whose browser remembers this one. */
const openedAt = (search: string, last: string | null) => composeOptions({ read: (key) => (key === "look" ? last : null), write: () => undefined }, search).look.chosen.id;

describe("the game's looks", () => {
  it("are ordinary 3D first, then pixel art, each with a picture for its card", () => {
    expect(GAME_LOOKS.map(({ id }) => id)).toEqual(["3d", "pixel-2"]);
    for (const { id, picture } of GAME_LOOKS) expect(picture, id).toContain(`/${id}.webp`);
  });

  it("open a page in the one its address asks for, else in the one chosen last", () => {
    expect(openedAt("?game=7&look=pixel-2", "3d")).toBe("pixel-2");
    expect(openedAt("?look=woodcut", "pixel-2")).toBe("pixel-2");
    expect(openedAt("", null)).toBe("3d");
  });

  it.each([["pixel-2-new", "pixel-2"], ["pixel-3", "pixel-2"], ["drawn", "3d"]])("open for whoever chose %s last, or comes by its address, which is there no more, in %s", (gone, now) => {
    expect([openedAt("", gone), openedAt(`?look=${gone}`, null)]).toEqual([now, now]);
  });

  it("each draw a battle too", () => {
    const { grimdark } = looksByMood({ read: () => Promise.reject(new Error("no such file")), modelUrl: modelPath }, { yaw: 0, metresHigh: 10 } as never);
    expect(GAME_LOOKS.map((look) => boardLookIn(grimdark, look).id)).toEqual(GAME_LOOKS.map(({ id }) => id));
    expect(() => boardLookIn(grimdark, { id: "woodcut" })).toThrow(Error);
  });
});
