import { beforeEach, describe, expect, it } from "vitest";
import type { JsonObject } from "../../../admin/editor/json.ts";
import { isPutAway } from "../../../admin/editor/schema.ts";
import * as scenes from "../../../admin/lootingHell/looks/scenes.ts";
import type { Describe } from "../../../admin/lootingHell/looks/scenes.ts";
import { newFigure } from "../../../admin/lootingHell/wardrobe/figures.ts";
import { CAMP_MODELS } from "../../../admin/lootingHell/campModels.ts";
import type { GameFigure } from "../../../admin/lootingHell/gameFigures.ts";
import { MODELS } from "../../../admin/lootingHell/models.ts";
import type { Figure } from "../../../admin/stage/figure.ts";
import { FakeView } from "./fakePanelView.ts";
import { FakePixelFigures } from "./fakePixelFigures.ts";

let pixels: FakePixelFigures;
beforeEach(() => {
  pixels = new FakePixelFigures();
});

/** A scene, with what it shows in pixel art asked for as when that is chosen: its figures, and all that is said of them. */
const both = (describe: Describe) => (record: JsonObject, view: FakeView) => {
  const scene = describe(record, view, pixels);
  const inPixels = scene.alsoAs?.pixel?.();
  return { ...scene, pixelArt: inPixels?.figures, inPixels };
};
const bandScene = both(scenes.bandScene);
const campScene = both(scenes.campScene);
const fighterScene = both(scenes.fighterScene);
const figureScene = both(scenes.figureScene);
const injuryScene = both(scenes.injuryScene);
const modelScene = both(scenes.modelScene);
const partScene = both(scenes.partScene);
const propScene = both(scenes.propScene);

const fileOf = (model: string | undefined) => model?.split("/").at(-1);
const figure = (id: string, hands: JsonObject = {}): JsonObject => ({ id, name: id, body: { build: "man" }, head: { head: "head-young" }, clothes: { main: "tunic" }, hands: { right: "mallet", left: null, ...hands } });

/** A record's page, with a figure for scale among the content. */
function viewOf(collection: string, id: string, made: readonly string[] = []): FakeView {
  const view = new FakeView(collection, id);
  view.records.set("figures", [figure("drummer"), figure("brute", { left: "cleaver" }), figure("halberdier", { right: "halberd" })]);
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
  it("shows the grim one that stands in for it, and as pixel art its own, dressed as scenery of its kind", () => {
    const { figures, pixelArt, simple } = propScene({ id: "gallows", kind: "obstacle" }, viewOf("props", "gallows", ["props/gallows", "props/grim-gallows"]));
    const [inFull, inPixels] = [figures, pixelArt!].map((shown) => shown.filter(({ forScale }) => !forScale));
    expect(inFull!.map(({ model }) => fileOf(model))).toEqual(["grim-gallows.glb"]);
    expect(inPixels!.map(({ model }) => fileOf(model))).toEqual(["gallows.glb"]);
    expect([...inFull!, ...inPixels!].map(({ scenery }) => scenery)).toEqual(["obstacle", "obstacle"]);
    expect(simple).toBe(false);
  });

  it("shows both, told apart, as pixel art, where the battle draws the grim one there too", () => {
    const { figures, pixelArt, simple } = propScene({ id: "barrel", kind: "obstacle", grimInPixels: true }, viewOf("props", "barrel", ["props/barrel", "props/grim-barrel"]));
    expect(figures.map(({ model }) => fileOf(model))).toEqual(["grim-barrel.glb", "body.glb"]);
    const inPixels = pixelArt!.filter(({ forScale }) => !forScale);
    expect(inPixels.map(({ model }) => fileOf(model))).toEqual(["grim-barrel.glb", "barrel.glb"]);
    expect(new Set(inPixels.map(({ label }) => label)).size).toBe(2);
    expect([...figures, ...pixelArt!].filter(({ forScale }) => !forScale).map(({ scenery }) => scenery)).toEqual(["obstacle", "obstacle", "obstacle"]);
    expect(simple).toBe(false);
  });

  it("shows how large it is beside another man once the one who stands there is deleted, and alone where there is none", () => {
    const view = viewOf("props", "barrel", ["props/barrel"]);
    const beside = () => {
      const { figures, pixelArt } = propScene({ id: "barrel" }, view);
      return [figures, pixelArt!].map((shown) => shown.filter(({ forScale }) => forScale).length);
    };
    expect(beside()).toEqual([1, 1]);
    view.records.set("figures", [{ ...figure("cook"), body: { build: "woman" } }, figure("brute", { left: "cleaver" })]);
    expect(beside()).toEqual([1, 1]);
    view.records.set("figures", [{ ...figure("cook"), body: { build: "woman" } }]);
    expect(beside()).toEqual([0, 0]);
  });

  it("says that one with no grim one yet is only simple, and shows a grim one on its own page as it is", () => {
    expect(propScene({ id: "gallows" }, viewOf("props", "gallows", ["props/gallows"]))).toMatchObject({ simple: true, figures: [{ model: "/props/gallows.glb" }, {}] });
    const itself = propScene({ id: "grim-barrel" }, viewOf("props", "grim-barrel", ["props/barrel", "props/grim-barrel"]));
    for (const shown of [itself.figures, itself.pixelArt!]) expect(shown.filter(({ forScale }) => !forScale).map(({ model }) => fileOf(model))).toEqual(["grim-barrel.glb"]);
  });

  it("shows a house to go into in its parts, side by side, each said what it is, those that are made", () => {
    const house = { top: "farm-top", door: "farm-door", storeys: [{ level: 1, prop: "farm-upper" }, { level: -1, prop: "farm-cellar" }] };
    const partsIn = (made: readonly string[]) => propScene({ id: "farm", kind: "building", house }, viewOf("props", "farm", made)).figures.filter(({ forScale }) => !forScale);
    const all = partsIn(["props/farm", "props/farm-top", "props/farm-door", "props/farm-upper", "props/farm-cellar"]);
    expect(all.map(({ model }) => fileOf(model))).toEqual(["farm.glb", "farm-upper.glb", "farm-cellar.glb", "farm-top.glb", "farm-door.glb"]);
    expect(new Set(all.map(({ label }) => label)).size).toBe(5);
    expect(partsIn(["props/farm", "props/farm-top"]).map(({ model }) => fileOf(model))).toEqual(["farm.glb", "farm-top.glb"]);
  });

  it("has nothing to show before its model is made", () => {
    expect(propScene({ id: "hut" }, viewOf("props", "hut"))).toMatchObject({ figures: [], notes: [expect.any(String)] });
  });
});

describe("a figure's and a warband's page", () => {
  it("ask for a figure's model for pixel art only when that is to be shown", () => {
    const { alsoAs } = scenes.figureScene(figure("halberdier"), viewOf("figures", "halberdier"), pixels);
    expect(pixels.asked).toEqual([]);
    alsoAs!.pixel!();
    expect(pixels.asked).toEqual(["halberdier"]);
  });

  it("show in pixel art what the figure holds as made for that, and find each thing on it as in full quality", () => {
    const { figures: [full], pixelArt: [sculpted] = [] } = figureScene(figure("brute", { left: "cleaver" }), viewOf("figures", "brute"));
    expect(sculpted!.attached!.map(({ model }) => fileOf(model))).toEqual(["mallet.glb", "cleaver.glb"]);
    for (const { model } of sculpted!.attached!) expect(model).toContain("/sculpted/held/");
    expect(sculpted!.attached!.map(({ part, bone }) => [part, bone])).toEqual(full!.attached!.map(({ part, bone }) => [part, bone]));
    expect(new Set(Object.values(sculpted!.pieces!))).toEqual(new Set([full!.part, ...full!.worn!.map(({ part }) => part)]));
    expect(sculpted!.pieces!["tunic"]).toBe("clothes.main");
  });

  it("show a figure that never had a model for pixel art as it is in full quality, until it has one, and say that it is being made", () => {
    pixels.stands = () => ({ model: null, making: "" });
    const { figures, inPixels } = figureScene(figure("newcomer"), viewOf("figures", "newcomer"));
    expect(inPixels!.figures).toEqual(figures);
    expect(inPixels!.making).not.toBe("");
    pixels.stands = () => ({ model: null, making: "Downloading" });
    expect(figureScene(figure("newcomer"), viewOf("figures", "newcomer")).inPixels!.making).toBe("Downloading");
  });

  it("say of a whole band that one of it is being made, or couldn't be", () => {
    const view = viewOf("warbands", "mob");
    const band: JsonObject = { id: "mob", recruits: [{ id: "a", name: "First", figure: figure("one") }, { id: "b", name: "Second", figure: figure("two") }] };
    expect(bandScene(band, view).inPixels).toMatchObject({ figures: [{ label: "First" }, { label: "Second" }], notes: [] });
    expect(bandScene(band, view).inPixels!.making).toBeUndefined();
    pixels.stands = (id) => (id === "two" ? { model: null, making: "" } : { model: "/one.glb", failed: "no Blender" });
    const { making, notes } = bandScene(band, view).inPixels!;
    expect(making).toBeDefined();
    expect(notes).toEqual([expect.stringContaining("no Blender")]);
  });

  it("offer in pixel art the moves its model has, called as in full quality", () => {
    const { figures, pixelArt } = figureScene(figure("arquebusier", { right: "arquebus" }), viewOf("figures", "arquebusier"));
    const shot = (scene: readonly Figure[]) => scene[0]!.moves!.find(({ id }) => id === "attack")!;
    expect(shot(pixelArt!).label).toBe(shot(figures).label);
    expect(shot(figures).clip).not.toBe("attack");
    // The clips of a battle figure are named after its moves.
    expect(pixelArt![0]!.moves!.map(({ clip }) => clip)).toEqual(figures[0]!.moves!.map(({ id }) => id));
  });

  it("show a figure as an AI drew it, with the moves it has at its best, and a band so only when all of it has been drawn", () => {
    const [drawn, never] = [figure("matriarch"), figure("newcomer")];
    const { figures, alsoAs } = figureScene(drawn, viewOf("figures", "matriarch"));
    const [inGame] = alsoAs!.drawn!().figures;
    expect(inGame!.model).toContain("/drawn/matriarch.glb");
    expect(inGame!.moves!.map(({ label }) => label)).toEqual(figures[0]!.moves!.map(({ label }) => label));
    expect(figureScene(never, viewOf("figures", "newcomer")).alsoAs!.drawn).toBeUndefined();
    const bandOf = (...recruits: readonly JsonObject[]) => bandScene({ id: "mob", recruits: recruits.map((each) => ({ id: each["id"]!, name: "One", figure: each })) }, viewOf("warbands", "mob"));
    expect(bandOf(drawn).alsoAs!.drawn).toBeDefined();
    expect(bandOf(drawn, never).alsoAs!.drawn).toBeUndefined();
  });

  it("show the fighter type the user turned to last, the first until then", () => {
    const view = viewOf("warbands", "mob");
    const band: JsonObject = { id: "mob", recruits: [{ id: "a", name: "First", figure: figure("halberdier") }, { id: "b", name: "Second", figure: figure("halberdier") }] };
    view.records.set("warbands", [band]);
    expect(fighterScene(band, view).figures.map(({ label }) => label)).toEqual(["First"]);
    view.turnedTo.set("recruits", "b");
    expect(fighterScene(band, view).figures.map(({ label }) => label)).toEqual(["Second"]);
    expect(fighterScene({ id: "mob", recruits: [] }, view).notes).toHaveLength(1);
  });

  it("show a fighter that is a creature as the creature it is, in both versions", () => {
    const view = viewOf("warbands", "mob");
    const band: JsonObject = { id: "mob", recruits: [{ id: "a", name: "Rex", figure: newFigure("Rex", "hellhound") }] };
    view.records.set("warbands", [band]);
    const [fighter, creature] = [fighterScene(band, view), modelScene({ id: "hellhound" }, viewOf("models", "hellhound"))];
    expect(fighter.figures[0]).toMatchObject({ model: creature.figures[0]!.model, moves: creature.figures[0]!.moves, label: "Rex" });
    expect(fighter.pixelArt![0]!.model).toBe(creature.pixelArt![0]!.model);
  });
});

describe("a lasting injury's page", () => {
  /** Two of the game's own figures with heads that people have, and one with a pig's. */
  const hurt = (id: string) => {
    const view = viewOf("injuries", id);
    const men = [figure("halberdier"), figure("drummer"), { ...figure("pig-butcher"), head: { head: "head-pig" } }];
    view.records.set("figures", men);
    return injuryScene({ id }, view);
  };
  /** The meshes that are drawn of each figure. */
  const shown = (figures: readonly Figure[] | undefined) => figures?.map(({ show }) => show);

  it("shows what the injury leaves on one figure for each piece the wardrobe has for it, in both versions", () => {
    const { figures, pixelArt } = hurt("lost-eye");
    expect(figures.map(({ label }) => label)).toEqual(["halberdier", "pig-butcher"]);
    expect(shown(figures)).toEqual([["fighter", "lost-eye"], ["fighter", "lost-eye"]]);
    expect(shown(pixelArt)).toEqual(shown(figures));
    expect(pixelArt!.every(({ lostEyes }: GameFigure) => lostEyes?.length === 1)).toBe(true);
    expect(hurt("mangled-hand").figures).toHaveLength(1);
  });

  it("shows a smashed leg in place of the figure's own", () => {
    expect(shown(hurt("smashed-leg").figures)).toEqual([["smashed-leg", "fighter-smashed-leg"]]);
  });

  it("leaves injuries off a figure that is shown unhurt, though its model holds them", () => {
    expect(shown(figureScene(figure("halberdier"), viewOf("figures", "halberdier")).pixelArt)).toEqual([["fighter"]]);
  });
});

describe("what the game's own code lists", () => {
  const shownModels = (MODELS.given ?? []).filter((model) => !isPutAway(MODELS, model));

  it("has a page for each model, not for what is made by dressing one, nor for those of the old style", () => {
    expect(shownModels.map(({ id }) => id)).toEqual(["human", "skeleton", "flayer", "hellhound"]);
  });

  it("shows a human as both a woman and a man, clothed and told apart by name, and a skeleton as bare bones", () => {
    const scene = (id: string) => modelScene(shownModels.find((model) => model["id"] === id)!, viewOf("models", id)).figures;
    expect(scene("human").map(({ model, label }) => [model, label])).toEqual([[expect.stringContaining("/woman/"), "Woman"], [expect.stringContaining("/man/"), "Man"]]);
    for (const { worn = [] } of scene("human")) expect(worn.map(({ model }) => fileOf(model))).toEqual(expect.arrayContaining(["tunic.glb", "trousers.glb"]));
    const [bones, ...others] = scene("skeleton");
    expect(others).toEqual([]);
    expect(bones!.worn!.map(({ model }) => fileOf(model))).toEqual(["head-skull.glb"]);
  });

  it("shows hell's creatures in both versions", () => {
    for (const id of ["flayer", "hellhound"]) {
      const { figures, pixelArt } = modelScene({ id }, viewOf("models", id));
      expect(figures[0]!.model).not.toBe(pixelArt![0]!.model);
    }
    expect(modelScene({ id: "unicorn" }, viewOf("models", "unicorn")).notes).toHaveLength(1);
  });

  it("has every building of the camp at each of its levels, beside a figure for scale", () => {
    const jaw = CAMP_MODELS.given!.find(({ id }) => id === "gaping-jaw")!;
    const { figures } = campScene(jaw, viewOf("camp", "gaping-jaw"));
    expect(figures.map(({ model }) => fileOf(model))).toEqual(["gaping-jaw-1.glb", "gaping-jaw-2.glb", "gaping-jaw-3.glb", "body.glb"]);
    // Each goes up out of the one before it, the first out of an empty plot.
    expect(figures.map(({ before }) => before && fileOf(before))).toEqual(["empty-plot.glb", "gaping-jaw-1.glb", "gaping-jaw-2.glb", undefined]);
    expect(figures[0]!.worked!.map(({ id }) => id)).toEqual(["stands", "goes-up", "half-built", "comes-down"]);
    expect(campScene(CAMP_MODELS.given!.find(({ id }) => id === "bench")!, viewOf("camp", "bench")).figures[0]!.worked).toBeUndefined();
  });
});
