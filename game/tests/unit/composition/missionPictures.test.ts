import { join } from "node:path";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { raidsOf } from "../../../src/domain/model/hell";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { MISSION_PICTURES } from "../../../src/themes/lootingHell/missionPictures";
import { standsFree } from "../../../tools/missionPictures/print.ts";

const PRINTS = join(import.meta.dirname, "../../../src/themes/lootingHell/missionPictures");

describe("the missions' prints", () => {
  it("has one for every mission on the board, and none for a mission that is gone", () => {
    const { missions, hell = [] } = LOOTING_HELL;
    const pictured = [...MISSION_PICTURES.keys()];
    expect(pictured).toEqual(expect.arrayContaining(missions.map(({ id }) => id)));
    expect([...missions, ...raidsOf(hell)].map(({ id }) => id)).toEqual(expect.arrayContaining(pictured));
  });

  it.each([...MISSION_PICTURES.keys()])("stands free on its sheet, with nothing of it cut off: %s", async (id) => {
    const { data, info } = await sharp(join(PRINTS, `${id}.webp`)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    expect(standsFree({ width: info.width, height: info.height, pixels: new Uint8ClampedArray(data) })).toBe(true);
  });
});
