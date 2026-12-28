import { describe, expect, it } from "vitest";
import { FIGURE_SETS } from "../../../src/composition/figureSets";
import type { FigureSource } from "../../../src/presentation/battle/figureSource";
import { openingOnBand } from "../../../src/presentation/battle/tactics/openingView";
import { TRIAL_BANDS } from "../../../src/themes/trialBattle/trialBands";
import { boardOf, fighterOf } from "../support/battleFixtures";
import { isServed, readModel } from "../support/publicFiles";
import { looksByMood } from "../../../src/composition/looksByMood";
import { GAME_LOOKS } from "../../../src/composition/gameLooks";

/** The look the game opens in. */
const OPENS_IN = GAME_LOOKS[0].id;
const KINDS = [...new Set(TRIAL_BANDS.flatMap((band) => band.recruits.map((recruit) => recruit.id)))];

describe("the looks of a battle, in each mood", () => {
  it("draws every look with the figures made for each, opening in ordinary 3D", () => {
    const { bright: looks, grimdark } = looksByMood({ read: readModel, modelUrl: () => null }, openingOnBand(1280, 800));
    expect(looks.map((look) => look.id)).toEqual([OPENS_IN, "pixel-2", "pixel-3", "drawn"]);
    const others: Readonly<Record<string, FigureSource>> = { [OPENS_IN]: FIGURE_SETS.smooth, drawn: FIGURE_SETS.drawn };
    for (const look of looks) {
      expect(look.picture, look.id).toContain(`/${look.id}.webp`);
      for (const recruitId of KINDS) expect(look.figureOf({ fighter: fighterOf("a", "south", { recruitId }), warbandTypeId: "trial-band", figure: recruitId, look: null, fitOf: () => null })).toBe((others[look.id] ?? FIGURE_SETS.pixel)(recruitId));
    }
    // The same looks in both moods, but for the ground and the light.
    expect(grimdark.map(({ id }) => id)).toEqual(looks.map(({ id }) => id));
    const board = boardOf({ soil: "grass" });
    for (const look of looks) expect(look.boardAs?.(board) ?? board, look.id).toBe(board);
    for (const look of grimdark) expect(look.boardAs?.(board).soil, look.id).not.toBe(board.soil);
    for (const figures of Object.values(FIGURE_SETS)) {
      for (const recruitId of KINDS) expect(figures(recruitId)).not.toBeNull();
      expect(figures("nobody")).toBeNull();
    }
  });

  it("draws Hell's scenery in full quality in ordinary 3D and as made for pixel art in pixels, where only what belongs above ground turns grim", () => {
    const { bright, grimdark } = looksByMood({ read: readModel, modelUrl: (collection, id) => `${collection}/${id}` }, openingOnBand(1280, 800));
    const drawnBy = (looks: typeof bright, id: string) => ["pew", "barrel"].map((prop) => looks.find((look) => look.id === id)?.propModel?.(prop));
    for (const looks of [bright, grimdark]) expect(drawnBy(looks, OPENS_IN)).toEqual(["props/grim-pew", "props/grim-barrel"]);
    expect(drawnBy(grimdark, "pixel-2")).toEqual(["props/pew", "props/grim-barrel"]);
    expect(drawnBy(bright, "pixel-2")).toEqual(["props/pew", "props/barrel"]);
  });

  it("has somebody stand in, in every look, for a fighter whose type was deleted since they were hired", () => {
    const { bright, grimdark } = looksByMood({ read: readModel, modelUrl: () => null }, openingOnBand(1280, 800));
    for (const look of [...bright, ...grimdark]) {
      const figure = look.figureOf({ fighter: fighterOf("a", "south", { recruitId: "deleted-since" }), warbandTypeId: "mad-megs-mob", figure: null, look: null, fitOf: () => null });
      expect(isServed(figure?.body ?? "nobody"), look.id).toBe(true);
    }
  });
});
