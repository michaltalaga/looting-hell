import { beforeEach, describe, expect, it } from "vitest";
import type { CampLook } from "../../../../../src/presentation/camp/road/campLook";
import type { Burden } from "../../../../../src/presentation/camp/stage/campFigures";
import { CampFigures } from "../../../../../src/presentation/camp/stage/campFigures";
import { LOOK, WOMAN } from "../campFixtures";

const TOE = "/toe-on-cushion.glb";
const HELPED: CampLook = { ...LOOK, figureOf: () => ({ ...WOMAN }), lendAHand: ["stranger"] };
const inArms = (model: string, isShown = false): Burden => ({ inArms: { model, isShown }, pack: null });

let figures: CampFigures;
beforeEach(() => {
  figures = new CampFigures(HELPED);
  figures.dress({ band: [], dead: [] }, [{ id: "porter" }]);
});

describe("whoever has something with them in the camp", () => {
  it("is drawn with it in both arms, and nobody else is, until they have it no more", () => {
    const [before, other] = [figures.of("porter"), figures.of("stranger")];
    figures.load(new Map([["porter", inArms(TOE, true)]]));
    const laden = figures.of("porter")!;
    expect(laden.held.at(-1)).toMatchObject({ model: TOE, fitted: "hugged", turned: true });
    expect(figures.of("stranger")).toBe(other);
    figures.load(new Map());
    expect(figures.of("porter")).toBe(before);
  });

  it("has its front to whoever comes up to them only where it is shown", () => {
    figures.load(new Map([["porter", inArms(TOE)]]));
    expect(figures.of("porter")!.held.at(-1)!.turned ?? false).toBe(false);
  });

  it("is one and the same figure while they have the same, as what is measured on it is kept for it", () => {
    figures.load(new Map([["porter", inArms(TOE)]]));
    const laden = figures.of("porter");
    figures.load(new Map([["porter", inArms(TOE)]]));
    expect(figures.of("porter")).toBe(laden);
    figures.load(new Map([["porter", inArms("/painting.glb")]]));
    expect(figures.of("porter")).not.toBe(laden);
  });

  it("may have a pack on their back besides, which stays there once their arms are empty", () => {
    const models = () => figures.of("porter")!.held.map(({ model }) => model);
    figures.load(new Map([["porter", { ...inArms(TOE), pack: "/pack.glb" }]]));
    expect(models()).toEqual(expect.arrayContaining([TOE, "/pack.glb"]));
    figures.load(new Map([["porter", { inArms: null, pack: "/pack.glb" }]]));
    expect(models()).toContain("/pack.glb");
    expect(models()).not.toContain(TOE);
  });
});
