import { describe, expect, it } from "vitest";
import { campStyles } from "../../../src/composition/campStyles";
import { GAME_LOOKS } from "../../../src/composition/gameLooks";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { isServed } from "../support/publicFiles";

const styles = campStyles(() => Promise.reject(new Error("not read")));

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

  it("load what draws the camp in each", async () => {
    for (const style of styles) expect(await style.camp()).toBeTypeOf("function");
  });
});
