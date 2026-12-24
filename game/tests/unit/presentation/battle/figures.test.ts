import { describe, expect, it } from "vitest";
import type { FighterLook, PartFit } from "../../../../src/domain/model/look";
import { figureOf } from "../../../../src/presentation/battle/fighterFigure";
import type { ModelCollection, ModelFiles } from "../../../../src/presentation/battle/modelCatalogue";
import { modelCatalogue, modelPath } from "../../../../src/presentation/battle/modelCatalogue";
import { pixelFigureOf } from "../../../../src/presentation/battle/pixelFigure";
import { fighterOf } from "../../support/battleFixtures";

const LOOK: FighterLook = { body: "man", skin: "#c08060", head: null, hat: "hood", rightHand: "club", leftHand: "lantern", back: null, clothes: { shirt: "#aa0000", trousers: null } };

const TILTED: PartFit = { turn: { x: 0, y: 90, z: 0 }, offset: { x: 0, y: 0.1, z: 0 } };
const fitOf = (partId: string) => (partId === "club" ? TILTED : null);

const files = (made: Partial<Record<ModelCollection, string[]>>): ModelFiles => ({
  made: (collection) => Promise.resolve(new Set(made[collection] ?? [])),
  read: () => Promise.reject(new Error("not read in this test")),
});

describe("the model catalogue", () => {
  it("knows where each made model is, and that the rest aren't made", async () => {
    const modelUrl = await modelCatalogue(files({ bodies: ["man"], parts: ["club"] }));
    expect(modelUrl("bodies", "man")).toBe(modelPath("bodies", "man"));
    expect(modelUrl("parts", "club")).toBe(modelPath("parts", "club"));
    expect(modelUrl("props", "house")).toBeNull();
    expect(modelPath("props", "house")).not.toBe(modelPath("parts", "house"));
  });
});

describe("a fighter's figure", () => {
  it("shows its body with its own head, the clothes worn in their colours, and its skin", async () => {
    const figure = figureOf(LOOK, await modelCatalogue(files({ bodies: ["man"], parts: ["hood", "club"] })), fitOf)!;
    expect(figure.body).toBe(modelPath("bodies", "man"));
    expect(new Set(figure.show)).toEqual(new Set(["body", "body-under-trousers", "shirt", "head", "eyes"]));
    expect(figure.tints).toMatchObject({ body: LOOK.skin, head: LOOK.skin, shirt: "#aa0000" });
    expect(figure.tints["trousers"]).toBeUndefined();
  });

  it("shows the skin under a layer of clothes only where that layer isn't worn, in the skin's colour", async () => {
    const figure = figureOf(LOOK, await modelCatalogue(files({ bodies: ["man"] })), fitOf)!;
    expect(figure.show).toContain("body-under-trousers");
    expect(figure.show).not.toContain("body-under-shirt");
    expect(figure.tints["body-under-trousers"]).toBe(LOOK.skin);
  });

  it("hangs each part that has a model at its slot's bone, leaving out parts not yet made", async () => {
    const figure = figureOf(LOOK, await modelCatalogue(files({ bodies: ["man"], parts: ["hood", "club"] })), fitOf)!;
    expect(figure.held).toHaveLength(2);
    expect(new Set(figure.held.map((held) => held.bone)).size).toBe(2);
    expect(figure.held.map((held) => held.model)).toEqual([modelPath("parts", "hood"), modelPath("parts", "club")]);
    expect(figure.held.map((held) => held.fit)).toEqual([null, TILTED]);
  });

  it("shows a stump instead of the head when the head is replaced or missing", async () => {
    const modelUrl = await modelCatalogue(files({ bodies: ["man"], parts: ["skull"] }));
    const headless = figureOf({ ...LOOK, head: "headless" }, modelUrl, fitOf)!;
    expect(headless.show).toContain("stump");
    expect(headless.show).not.toContain("head");
    expect(headless.held).toEqual([]);
    const skull = figureOf({ ...LOOK, head: "skull" }, modelUrl, fitOf)!;
    expect(skull.held).toHaveLength(1);
    expect(skull.show).not.toContain("eyes");
  });

  it("has no figure while its body has no model", async () => {
    expect(figureOf(LOOK, await modelCatalogue(files({})), fitOf)).toBeNull();
  });
});

describe("a pixel fighter's figure", () => {
  const order = (look: FighterLook | null) => ({ fighter: fighterOf("a", "south", { recruitId: "rioter" }), warbandTypeId: "mob", figure: null, look, fitOf });

  it("is its kind's own model, holding its look's things bigger than made", async () => {
    const figure = pixelFigureOf(order(LOOK), await modelCatalogue(files({ bodies: ["man"], parts: ["hood", "club"], "pixel-fighters": ["mob.rioter"] })))!;
    expect(figure.body).toBe(modelPath("pixel-fighters", "mob.rioter"));
    expect(figure.tints).toEqual({});
    expect(figure.held.map((held) => held.model)).toEqual([modelPath("parts", "hood"), modelPath("parts", "club")]);
    expect(figure.held[1]?.fit).toEqual(TILTED);
    expect(figure.held[1]?.grown?.times).toBeGreaterThan(1);
  });

  it("leaves out a hat its model already wears", async () => {
    const figure = pixelFigureOf(order({ ...LOOK, hat: "coif" }), await modelCatalogue(files({ parts: ["coif", "club"], "pixel-fighters": ["mob.rioter"] })))!;
    expect(figure.held.map((held) => held.model)).toEqual([modelPath("parts", "club")]);
  });

  it("is the plain figure while its kind has no pixel fighter, and nothing without a look", async () => {
    const modelUrl = await modelCatalogue(files({ bodies: ["man"], parts: ["hood", "club"] }));
    expect(pixelFigureOf(order(LOOK), modelUrl)).toEqual(figureOf(LOOK, modelUrl, fitOf));
    expect(pixelFigureOf(order(null), modelUrl)).toBeNull();
  });
});
