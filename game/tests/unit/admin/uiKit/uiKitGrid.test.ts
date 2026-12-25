import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { AiJobs } from "../../../../admin/ai/aiJobs.ts";
import { drawn } from "../../../../admin/lootingHell/uiKit/picture.ts";
import { SHARP_PICTURE_FILES } from "../../../../admin/lootingHell/uiKit/sharpPictureFiles.ts";
import { UI_KIT_GRID, UI_KIT_GRID_OF, UI_KIT_RECIPE } from "../../../../admin/lootingHell/uiKit/uiKitGrid.ts";
import { UI_KITS_FOLDER, uiKitMaker } from "../../../../admin/lootingHell/uiKit/uiKitMaker.ts";

const LOOK = { sheet: "torn parchment", button: "a strip of parchment", mainButton: "", seal: "", mood: "grim" };
const BUTTON = { id: "button", name: "Button", description: "a button", madeOf: "button", scaling: "nine-slice", shape: "rectangle", width: 96, height: 48, cornerWidth: 12, cornerHeight: 8, reach: 4, states: { hover: true, pressed: false, disabled: false } };
const MOB = { id: "mob", name: "The mob", conceptArt: "warbands/mob/concept.jpg", prompt: "a mob", seed: 9, uiLook: LOOK };
const content = (components: readonly object[] = [BUTTON], warbands: readonly object[] = [MOB]) => new Map([["warbands", warbands], ["ui-components", components]]) as never;

describe("the UI kit grid", () => {
  it("has a row per warband, shown on the warband's page, and a column per UI component", () => {
    expect(UI_KIT_GRID_OF.rows(content())).toEqual([{ id: "mob", label: "The mob" }]);
    expect(UI_KIT_GRID_OF.rowsOnRecords?.collection).toBe("warbands");
    expect(UI_KIT_GRID_OF.columns(content([{ id: "token" }]))).toEqual([{ id: "token", label: "token" }]);
    expect(UI_KIT_GRID_OF.rows(new Map())).toEqual([]);
  });

  it("makes a piece from the warband's words for its material and the component, not their names or the concept art, with the recipe's version", () => {
    const wanted = UI_KIT_GRID_OF.cellFrom(content(), "mob", "button");
    expect(wanted).toEqual({ from: { recipe: UI_KIT_RECIPE, look: { material: LOOK.button, mood: LOOK.mood, seed: 9 }, component: { ...BUTTON, name: undefined } } });
    const renamed = UI_KIT_GRID_OF.cellFrom(content([{ ...BUTTON, name: "Knob" }], [{ ...MOB, name: "Rabble", prompt: "another mob", conceptArt: "warbands/mob/other.jpg" }]), "mob", "button");
    expect(renamed).toEqual(wanted);
  });

  it("shows only the pieces of a material as out of date when its words change", () => {
    const sheet = { ...BUTTON, id: "card", madeOf: "sheet" };
    const cells = (uiLook: object) => ["button", "card"].map((column) => UI_KIT_GRID_OF.cellFrom(content([BUTTON, sheet], [{ ...MOB, uiLook }]), "mob", column));
    const [button, card] = cells(LOOK);
    const [otherButton, otherCard] = cells({ ...LOOK, button: "rusted iron" });
    expect(otherButton).toHaveProperty("from");
    expect(otherButton).not.toEqual(button);
    expect(otherCard).toEqual(card);
  });

  it.each([
    ["a warband that isn't there", content(), "nobody", "button"],
    ["a component that isn't there", content(), "mob", "nothing"],
    ["a warband with no words for it", content([BUTTON], [{ id: "mob", name: "The mob" }]), "mob", "button"],
    ["a component that can't be made", content([{ ...BUTTON, description: "" }]), "mob", "button"],
  ])("can't make a piece for %s", (_what, snapshot, row, column) => {
    expect(UI_KIT_GRID_OF.cellFrom(snapshot, row, column)).toHaveProperty("cannot");
  });
});

let root: string;
beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "ui-kit-maker-"));
});
afterEach(() => rm(root, { recursive: true, force: true }));

describe("the UI kit maker", () => {
  it("makes a cell by every step, from the words the grid gave it", async () => {
    const drawing = join(root, "drawn.png");
    await SHARP_PICTURE_FILES.write(drawing, drawn(200, 120, (x, y) => (x > 20 && x < 180 && y > 20 && y < 100 ? [190, 180, 150, 255] : [0, 0, 0, 255])));
    const asked: string[] = [];
    const ai: AiJobs = {
      run(request) {
        asked.push(JSON.stringify(request.todos));
        return Promise.resolve([{ files: [drawing], output: null, seed: 1 }]);
      },
    };
    const maker = uiKitMaker(root, ai, SHARP_PICTURE_FILES);
    expect(maker.grid).toBe(UI_KIT_GRID);
    expect(maker.folder).toBe(join(root, UI_KITS_FOLDER));
    expect(maker.preview).toBe("normal.webp");
    const wanted = UI_KIT_GRID_OF.cellFrom(content(), "mob", "button");
    const places = { folder: join(root, "cell"), steps: join(root, "steps"), shared: root };
    await maker.make({ row: "mob", column: "button", from: wanted && "from" in wanted ? wanted.from : null }, places, () => undefined);
    expect(asked).toHaveLength(1);
    expect(asked[0]).toContain(LOOK.button);
    const note = JSON.parse(await readFile(join(places.folder, "piece.json"), "utf8")) as Record<string, number>;
    expect(note).toMatchObject({ scaling: "nine-slice", looks: ["normal", "hover"] });
    // The margin for its shadow is round it on every side, and the game is told of it.
    const margin = ((note["width"] ?? 0) - BUTTON.width) / 2;
    expect(margin).toBeGreaterThan(0);
    expect(note).toMatchObject({ height: BUTTON.height + 2 * margin, cornerWidth: BUTTON.cornerWidth + margin, cornerHeight: BUTTON.cornerHeight + margin, reach: BUTTON.reach + margin });
  });
});
