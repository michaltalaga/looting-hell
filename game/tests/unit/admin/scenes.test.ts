import { describe, expect, it } from "vitest";
import type { JsonObject } from "../../../admin/editor/json.ts";
import { campScene, creatureScene, fighterScene, figureScene, partScene, propScene } from "../../../admin/lootingHell/looks/scenes.ts";
import { CAMP_MODELS } from "../../../admin/lootingHell/campModels.ts";
import { CREATURES } from "../../../admin/lootingHell/creatures.ts";
import type { Figure } from "../../../admin/stage/figure.ts";
import { FakeView } from "./fakePanelView.ts";

const fileOf = (model: string | undefined) => model?.split("/").at(-1);
const figure = (id: string, hands: JsonObject = {}): JsonObject => ({ id, name: id, body: { build: "man" }, head: { head: "head-young" }, clothes: { main: "tunic" }, hands: { right: "mallet", left: null, ...hands } });

/** A record's page, with a figure for scale among the content. */
function viewOf(collection: string, id: string, made: readonly string[] = []): FakeView {
  const view = new FakeView(collection, id);
  view.records.set("figures", [figure("drummer"), figure("brute", { left: "cleaver" }), figure("halberdier", { right: "halberd" }), figure("nobody-in-pixels")]);
  view.records.set("parts", [{ id: "mallet", handling: "chop" }, { id: "cleaver", handling: "chop" }, { id: "halberd", handling: "pole" }, { id: "partisan", handling: "pole" }, { id: "arquebus", handling: "gun" }]);
  view.made = new Set(made);
  return view;
}

describe("a weapon's page", () => {
  it("shows it in the hand of a dressed figure as every figure holds it, painted, and looks at it", () => {
    const { figures, pixelArt, simple } = partScene({ id: "cleaver", place: "hand" }, viewOf("parts", "cleaver", ["parts/cleaver"]));
    const asHeld = figureScene(figure("drummer", { right: "cleaver" }), viewOf("figures", "drummer")).figures[0]!;
    expect(figures[0]!.attached).toEqual(asHeld.attached!.map((part) => ({ ...part, inFocus: true })));
    expect(figures[0]!.attached![0]!.model).toContain("/wardrobe/held/");
    expect(pixelArt![0]!.attached).toMatchObject([{ bone: asHeld.attached![0]!.bone, inFocus: true }]);
    expect(simple).toBeUndefined();
  });

  it("shows it with somebody who uses such a thing, in both versions, so the hands and the moves fit it", () => {
    const { figures, pixelArt } = partScene({ id: "halberd", place: "hand" }, viewOf("parts", "halberd"));
    expect(fileOf(pixelArt![0]!.model)).toBe("halberdier.glb");
    expect(figures[0]!.moves!.find(({ id }) => id === "attack")!.clip).toBe("pole-attack");
    const partisan = partScene({ id: "partisan", place: "hand" }, viewOf("parts", "partisan", ["parts/partisan"]));
    expect(partisan.figures[0]!.moves).toEqual(figures[0]!.moves);
  });

  it("shows a new one, that no script painted yet, as the simple model it is, and what isn't held on its own", () => {
    const pike = partScene({ id: "pike", place: "hand" }, viewOf("parts", "pike", ["parts/pike"]));
    expect(pike).toMatchObject({ simple: true, figures: [{ attached: [{ model: "/parts/pike.glb" }] }] });
    expect(pike.pixelArt).toBeUndefined();
    expect(partScene({ id: "coif", place: "hat" }, viewOf("parts", "coif", ["parts/coif"])).figures).toEqual([{ model: "/parts/coif.glb" }]);
  });
});

describe("a prop's page", () => {
  it("shows the grim one that stands in for it, and both, told apart, as pixel art, dressed as scenery of its kind", () => {
    const { figures, pixelArt, simple } = propScene({ id: "barrel", kind: "obstacle" }, viewOf("props", "barrel", ["props/barrel", "props/grim-barrel"]));
    expect(figures.map(({ model }) => fileOf(model))).toEqual(["grim-barrel.glb", "body.glb"]);
    const inPixels = pixelArt!.filter(({ forScale }) => !forScale);
    expect(inPixels.map(({ model }) => fileOf(model))).toEqual(["grim-barrel.glb", "barrel.glb"]);
    expect(new Set(inPixels.map(({ label }) => label)).size).toBe(2);
    expect([...figures, ...pixelArt!].filter(({ forScale }) => !forScale).map(({ scenery }) => scenery)).toEqual(["obstacle", "obstacle", "obstacle"]);
    expect(simple).toBe(false);
  });

  it("says that one with no grim one yet is only simple, and shows a grim one on its own page as it is", () => {
    expect(propScene({ id: "gallows" }, viewOf("props", "gallows", ["props/gallows"]))).toMatchObject({ simple: true, figures: [{ model: "/props/gallows.glb" }, {}] });
    const itself = propScene({ id: "grim-barrel" }, viewOf("props", "grim-barrel", ["props/barrel", "props/grim-barrel"]));
    for (const shown of [itself.figures, itself.pixelArt!]) expect(shown.filter(({ forScale }) => !forScale).map(({ model }) => fileOf(model))).toEqual(["grim-barrel.glb"]);
  });

  it("has nothing to show before its model is made", () => {
    expect(propScene({ id: "hut" }, viewOf("props", "hut"))).toMatchObject({ figures: [], notes: [expect.any(String)] });
  });
});

describe("a figure's and a warband's page", () => {
  it("have a pixel-art version only for figures that were made in it", () => {
    expect(figureScene(figure("halberdier"), viewOf("figures", "halberdier")).pixelArt).toHaveLength(1);
    expect(figureScene(figure("nobody-in-pixels"), viewOf("figures", "nobody-in-pixels")).pixelArt).toBeUndefined();
  });

  it("offer in pixel art the moves its model has, called as in full quality", () => {
    const { figures, pixelArt } = figureScene(figure("arquebusier", { right: "arquebus" }), viewOf("figures", "arquebusier"));
    const shot = (scene: readonly Figure[]) => scene[0]!.moves!.find(({ id }) => id === "attack")!;
    expect(shot(pixelArt!).label).toBe(shot(figures).label);
    expect(shot(figures).clip).not.toBe("attack");
    // The clips of a battle figure are named after its moves.
    expect(pixelArt![0]!.moves!.map(({ clip }) => clip)).toEqual(figures[0]!.moves!.map(({ id }) => id));
  });

  it("show the fighter type the user turned to last, the first until then", () => {
    const view = viewOf("warbands", "mob");
    const band: JsonObject = { id: "mob", recruits: [{ id: "a", name: "First", figure: "halberdier" }, { id: "b", name: "Second", figure: "halberdier" }] };
    view.records.set("warbands", [band]);
    expect(fighterScene(band, view).figures.map(({ label }) => label)).toEqual(["First"]);
    view.turnedTo.set("recruits", "b");
    expect(fighterScene(band, view).figures.map(({ label }) => label)).toEqual(["Second"]);
    expect(fighterScene({ id: "mob", recruits: [] }, view).notes).toHaveLength(1);
  });
});

describe("what the game's own code lists", () => {
  it("has hell's newest creatures among the figures no wardrobe dresses, each in both versions", () => {
    const names = (CREATURES.given ?? []).map(({ id }) => id);
    expect(names).toEqual(expect.arrayContaining(["flayer", "hellhound"]));
    for (const dressed of ["hag", "skeleton", "nailed-skeleton"]) expect(names).not.toContain(dressed);
    for (const id of ["flayer", "hellhound"]) {
      const { figures, pixelArt } = creatureScene({ id }, viewOf("creatures", id));
      expect(figures[0]!.model).not.toBe(pixelArt![0]!.model);
    }
    expect(creatureScene({ id: "unicorn" }, viewOf("creatures", "unicorn")).notes).toHaveLength(1);
  });

  it("has every building of the camp at each of its levels, beside a figure for scale", () => {
    const jaw = CAMP_MODELS.given!.find(({ id }) => id === "gaping-jaw")!;
    const { figures } = campScene(jaw, viewOf("camp", "gaping-jaw"));
    expect(figures.map(({ model }) => fileOf(model))).toEqual(["gaping-jaw-1.glb", "gaping-jaw-2.glb", "gaping-jaw-3.glb", "body.glb"]);
  });
});
