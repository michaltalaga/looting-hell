import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import { campLooks } from "../../../src/composition/campLooks";
import { everyCampPicture } from "../../../src/composition/everyCampPicture";
import { STUDIO_RECIPE } from "../../../src/presentation/camp/babylon/campStudio";
import type { Likeness } from "../../../src/presentation/camp/road/campLook";
import { CAMP_PICTURES } from "../../../src/themes/lootingHell/campPictures";
import MADE from "../../../src/themes/lootingHell/campPictures/3d/made.json";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { whoIsIn } from "../presentation/camp/campFixtures";
import { fingerprint } from "../../../tools/campPictures/madeFrom.ts";

const PUBLIC = fileURLToPath(new URL("../../../public/", import.meta.url));
const pictures = everyCampPicture(LOOTING_HELL, campLooks());

describe("the camp's pictures made ahead", () => {
  it("has every picture a camp may show, and none that no camp shows any more", () => {
    expect([...CAMP_PICTURES.keys()].sort()).toEqual(pictures.map(({ name }) => name).sort());
  });

  it("shows the models as they are now: after changing one, run npm run bake:pictures", () => {
    const outOfDate = pictures.filter(({ name, models, posed }) => (MADE as Readonly<Record<string, string>>)[name] !== fingerprint({ models, posed, recipe: STUDIO_RECIPE }, PUBLIC));
    expect(outOfDate.map(({ name }) => name)).toEqual([]);
  });

  it("is made again when a model, the way a fighter holds things or the studio changes", () => {
    const now = { models: ["models/camp/bench.glb"], posed: "[]", recipe: 1 };
    const print = fingerprint(now, PUBLIC);
    expect(fingerprint({ ...now }, PUBLIC)).toBe(print);
    for (const change of [{ models: ["models/camp/kegs.glb"] }, { posed: "[1]" }, { recipe: 2 }]) expect(fingerprint({ ...now, ...change }, PUBLIC)).not.toBe(print);
  });

  it("asks the studio for what the picture is named for", async () => {
    const taker = { fighter: vi.fn((_look, likeness: Likeness, wounded: boolean) => Promise.resolve(`${whoIsIn(likeness)} ${wounded}`)), relic: vi.fn((_look, lootId: string) => Promise.resolve(lootId)) };
    const take = (name: string) => pictures.find((picture) => picture.name === name)?.take(taker);
    expect(await take("trial/dressed/smooth/hag")).toBe("hag false");
    expect(await take("trial/dressed/smooth/rioter-wounded")).toBe("rioter true");
    expect(await take("trial/dressed/smooth/undertaker")).toBe("undertaker false");
    expect(await take("camp/toe-reliquary")).toBe("toe-of-st-servatius");
  });
});
