import { describe, expect, it, vi } from "vitest";
import { campStyles } from "../../../src/composition/campStyles";
import { GAME_LOOKS } from "../../../src/composition/gameLooks";
import { movesDoing } from "../../../src/presentation/camp/people/bandMoves";
import type { CampFigure } from "../../../src/presentation/camp/road/campLook";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { isServed } from "../support/publicFiles";

const styles = campStyles({ read: () => Promise.reject(new Error("not read")) });

describe("the camp's styles", () => {
  it("are one for each of the game's looks", () => {
    expect(styles.map(({ id }) => id)).toEqual(GAME_LOOKS.map(({ id }) => id));
  });

  it("draw every fighter as the figure made for that style, and take the camp's moves for it", () => {
    const [smooth, ...others] = styles;
    for (const { id: warband, recruits } of LOOTING_HELL.warbandTypes) {
      for (const { id } of recruits) {
        const plain = smooth?.looks.lookFor(warband).figureOf({ recruitId: id });
        for (const { looks } of others) {
          const figure = looks.lookFor(warband).figureOf({ recruitId: id });
          expect(figure && isServed(figure.body), id).toBe(true);
          expect(figure?.body).not.toBe(plain?.body);
          expect(figure?.campClips).toBe(plain?.campClips);
        }
      }
    }
  });

  it("have moves asked for ahead recorded for all of the game, where they are kept at all", () => {
    const ahead = vi.fn();
    const asked = movesDoing("tend", styles[0]?.looks.lookFor("mad-megs-mob").figureOf({ recruitId: "rioter" }) as CampFigure);
    for (const style of campStyles({ read: () => Promise.reject(new Error("not read")), moves: { recorded: vi.fn(), ahead } })) style.ahead([asked]);
    expect(ahead.mock.calls).toEqual(GAME_LOOKS.map(() => [asked]));
    expect(() => styles[0]?.ahead([asked])).not.toThrow();
  });

  it("load what draws the camp in each", async () => {
    for (const style of styles) expect(await style.camp()).toBeTypeOf("function");
  });
});
