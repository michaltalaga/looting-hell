import { describe, expect, it } from "vitest";
import { FIGURE_SETS } from "../../../src/composition/figureSets";
import { DRAWN_FIGURES, GAME_LOOKS } from "../../../src/composition/gameLooks";
import { looksByMood } from "../../../src/composition/looksByMood";
import { openingOnBand } from "../../../src/presentation/battle/tactics/openingView";
import { TRIAL_BANDS } from "../../../src/themes/trialBattle/trialBands";
import { shownBoard } from "../support/battleShown";
import { isServed, readModel } from "../support/publicFiles";

const KINDS = [...new Set(TRIAL_BANDS.flatMap((band) => band.recruits.map((recruit) => recruit.id)))];

describe("the looks of a battle, in each mood", () => {
  it("draws every look of the game with the figures made for it", () => {
    const { bright: looks, grimdark } = looksByMood({ read: readModel, modelUrl: () => null }, openingOnBand(1280, 800));
    expect(looks.map((look) => look.id)).toEqual(GAME_LOOKS.map(({ id }) => id));
    for (const [index, look] of looks.entries()) {
      expect(look.picture, look.id).toContain(`/${look.id}.webp`);
      for (const recruitId of KINDS) expect(look.figureOf({ warbandTypeId: "trial-band", recruitId, figure: recruitId, look: null, lastingInjuries: [], fitOf: () => null })).toBe(FIGURE_SETS[GAME_LOOKS[index]!.figures](recruitId));
    }
    // The same looks in both moods, but for the ground and the light.
    expect(grimdark.map(({ id }) => id)).toEqual(looks.map(({ id }) => id));
    const board = shownBoard({ soil: "grass" });
    for (const look of looks) expect(look.boardAs?.(board) ?? board, look.id).toBe(board);
    for (const look of grimdark) expect(look.boardAs?.(board).soil, look.id).not.toBe(board.soil);
    for (const figures of DRAWN_FIGURES.map((set) => FIGURE_SETS[set])) {
      for (const recruitId of KINDS) expect(figures(recruitId)).not.toBeNull();
      expect(figures("nobody")).toBeNull();
    }
  });

  it("draws Hell's scenery as made for pixel art, where only what belongs above ground turns grim", () => {
    const { bright, grimdark } = looksByMood({ read: readModel, modelUrl: (collection, id) => `${collection}/${id}` }, openingOnBand(1280, 800));
    const drawnBy = (looks: typeof bright, id: string) => ["pew", "barrel"].map((prop) => looks.find((look) => look.id === id)?.propModel?.(prop));
    expect(drawnBy(grimdark, "pixel-2")).toEqual(["props/pew", "props/grim-barrel"]);
    expect(drawnBy(bright, "pixel-2")).toEqual(["props/pew", "props/barrel"]);
  });

  it("has somebody stand in, in every look, for a fighter whose type was deleted since they were hired", () => {
    const { bright, grimdark } = looksByMood({ read: readModel, modelUrl: () => null }, openingOnBand(1280, 800));
    for (const look of [...bright, ...grimdark]) {
      const figure = look.figureOf({ warbandTypeId: "mad-megs-mob", recruitId: "deleted-since", figure: null, look: null, lastingInjuries: [], fitOf: () => null });
      expect(isServed(figure?.body ?? "nobody"), look.id).toBe(true);
    }
  });
});
