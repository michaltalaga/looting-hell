import { describe, expect, it } from "vitest";
import { ChoiceOption } from "../../../src/application/options/choiceOption";
import { boardLookIn } from "../../../src/composition/boardLooks";
import { composeOptions } from "../../../src/composition/composeOptions";
import { looksByMood } from "../../../src/composition/looksByMood";
import { DRAWN_FIGURES, GAME_LOOKS, PUT_AWAY_LOOKS } from "../../../src/composition/gameLooks";
import { modelPath } from "../../../src/presentation/battle/modelCatalogue";
import { MADE_LOOKS } from "../../../src/themes/lootingHell/figures/dressedLooks";

/** The look a page opens in with this in its address, for a player whose browser remembers this one. */
const openedAt = (search: string, last: string | null) => composeOptions({ read: (key) => (key === "look" ? last : null), write: () => undefined }, search).look.chosen.id;

describe("the game's looks", () => {
  it("are pixel art alone, with a picture for its card", () => {
    expect(GAME_LOOKS.map(({ id }) => id)).toEqual(["pixel-2"]);
    for (const { id, picture } of GAME_LOOKS) expect(picture, id).toContain(`/${id}.webp`);
  });

  it("open a page in the one its address asks for, else in the one chosen last", () => {
    const looks = [{ id: "pixel-2" }, { id: "woodcut" }];
    const opened = (asked: string | null, last: string | null) => new ChoiceOption({ read: () => last, write: () => undefined }, "look", looks, asked).chosen.id;
    expect([opened(null, null), opened("woodcut", "pixel-2"), opened("etching", "woodcut"), opened(null, "woodcut")]).toEqual(["pixel-2", "woodcut", "woodcut", "woodcut"]);
  });

  it("leave out the ones put away, which nothing is made for: whoever chose one last, or comes by its address, gets pixel art", () => {
    expect(PUT_AWAY_LOOKS.map(({ id }) => id)).toEqual(["3d"]);
    for (const { id, figures } of PUT_AWAY_LOOKS) {
      expect(GAME_LOOKS.map((look) => look.id)).not.toContain(id);
      expect(DRAWN_FIGURES).not.toContain(figures);
      expect([openedAt("", id), openedAt(`?look=${id}`, null)]).toEqual(["pixel-2", "pixel-2"]);
    }
  });

  it("have every dressed figure's models made, and no others", () => {
    expect([...MADE_LOOKS].sort()).toEqual(DRAWN_FIGURES.map((figures) => ({ smooth: "smooth", pixel: "sculpted" })[figures]).sort());
  });

  it.each([["pixel-2-new", "pixel-2"], ["pixel-3", "pixel-2"], ["drawn", "pixel-2"]])("open for whoever chose %s last, or comes by its address, which is there no more, in %s", (gone, now) => {
    expect([openedAt("", gone), openedAt(`?look=${gone}`, null)]).toEqual([now, now]);
  });

  it("each draw a battle too", () => {
    const { grimdark } = looksByMood({ read: () => Promise.reject(new Error("no such file")), modelUrl: modelPath }, { yaw: 0, metresHigh: 10 } as never);
    expect(GAME_LOOKS.map((look) => boardLookIn(grimdark, look).id)).toEqual(GAME_LOOKS.map(({ id }) => id));
    expect(() => boardLookIn(grimdark, { id: "woodcut" })).toThrow(Error);
  });
});
