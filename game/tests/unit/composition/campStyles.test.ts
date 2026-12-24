import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { campStyles } from "../../../src/composition/campStyles";
import { PIXEL_SIZES } from "../../../src/composition/pixelSizes";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";

const PUBLIC = fileURLToPath(new URL("../../../public/", import.meta.url));
const isMade = (file: string) => existsSync(`${PUBLIC}${file}`);
const styles = campStyles(() => Promise.reject(new Error("not read")));

describe("the camp's styles", () => {
  it("are ordinary 3D first, then pixel art in every size the battle has, each with a picture for its card", () => {
    expect(styles.map(({ id }) => id)).toEqual(["3d", ...PIXEL_SIZES.map((size) => `pixel-${size}`)]);
    for (const { picture } of styles) expect(picture !== null && isMade(picture), picture ?? "no picture").toBe(true);
  });

  it("draw every fighter as the figure made for that style, and take the camp's moves for it", () => {
    const [smooth, ...pixels] = styles;
    for (const { id: warband, recruits } of LOOTING_HELL.warbandTypes) {
      for (const { id } of recruits) {
        const plain = smooth?.looks.lookFor(warband).figureOf(id);
        for (const { looks } of pixels) {
          const figure = looks.lookFor(warband).figureOf(id);
          expect(figure && isMade(figure.body), id).toBe(true);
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
