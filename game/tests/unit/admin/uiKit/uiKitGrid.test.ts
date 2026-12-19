import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { AiJobs } from "../../../../admin/ai/aiJobs.ts";
import { blankPicture } from "../../../../admin/lootingHell/uiKit/picture.ts";
import { SHARP_PICTURE_FILES } from "../../../../admin/lootingHell/uiKit/sharpPictureFiles.ts";
import { UI_KIT_GRID, UI_KIT_GRID_OF, UI_KIT_RECIPE } from "../../../../admin/lootingHell/uiKit/uiKitGrid.ts";
import { UI_KITS_FOLDER, uiKitMaker } from "../../../../admin/lootingHell/uiKit/uiKitMaker.ts";

const THEME = { id: "ligne-claire", name: "Ligne claire", conceptArt: "art-themes/ligne-claire/concept.jpg", prompt: "a mob", seed: 9, palette: ["#201010", "#f0e0c0", "#a04030"], styleWords: ["ink"] };
const BUTTON = { id: "button", name: "Button", description: "a button", scaling: "nine-slice", shape: "rounded", width: 96, height: 48, border: 12, states: { hover: true, pressed: false, disabled: false } };
const MOB = { id: "mob", name: "The mob", artTheme: "ligne-claire" };
const content = (themes: readonly object[] = [THEME], components: readonly object[] = [BUTTON], warbands: readonly object[] = [MOB]) => new Map([["warbands", warbands], ["art-themes", themes], ["ui-components", components]]) as never;

describe("the UI kit grid", () => {
  it("has a row per warband, shown on the warband's page, and a column per UI component", () => {
    expect(UI_KIT_GRID_OF.rows(content())).toEqual([{ id: "mob", label: "The mob" }]);
    expect(UI_KIT_GRID_OF.rowsOnRecords?.collection).toBe("warbands");
    expect(UI_KIT_GRID_OF.columns(content([], [{ id: "token" }]))).toEqual([{ id: "token", label: "token" }]);
    expect(UI_KIT_GRID_OF.rows(new Map())).toEqual([]);
  });

  it("makes a piece from the warband's art theme's style and the component, not their names, with the recipe's version", () => {
    const wanted = UI_KIT_GRID_OF.cellFrom(content(), "mob", "button");
    expect(wanted).toEqual({ from: { recipe: UI_KIT_RECIPE, theme: { conceptArt: THEME.conceptArt, styleWords: ["ink"], palette: THEME.palette, seed: 9 }, component: { ...BUTTON, name: undefined } } });
    const renamed = UI_KIT_GRID_OF.cellFrom(content([{ ...THEME, name: "Other" }], [{ ...BUTTON, name: "Knob" }], [{ ...MOB, name: "Rabble" }]), "mob", "button");
    expect(renamed).toEqual(wanted);
    const bare = UI_KIT_GRID_OF.cellFrom(content([{ id: "bare", palette: ["#000000", "#ffffff"] }], [BUTTON], [{ ...MOB, artTheme: "bare" }]), "mob", "button");
    expect(bare).toMatchObject({ from: { theme: { conceptArt: null, styleWords: [], seed: 0 } } });
  });

  it("shows a warband's pieces as out of date, not gone, when it takes another art theme", () => {
    const other = { ...THEME, id: "woodcut", palette: ["#000000", "#ffffff"] };
    const before = UI_KIT_GRID_OF.cellFrom(content([THEME, other]), "mob", "button");
    const after = UI_KIT_GRID_OF.cellFrom(content([THEME, other], [BUTTON], [{ ...MOB, artTheme: "woodcut" }]), "mob", "button");
    expect(after).toHaveProperty("from");
    expect(after).not.toEqual(before);
  });

  it.each([
    ["a warband that isn't there", content(), "nobody", "button"],
    ["a component that isn't there", content(), "mob", "nothing"],
    ["a warband with no art theme", content([THEME], [BUTTON], [{ ...MOB, artTheme: null }]), "mob", "button"],
    ["a warband whose art theme isn't there", content([]), "mob", "button"],
    ["a theme with no palette", content([{ ...THEME, palette: ["#000000"] }]), "mob", "button"],
    ["a component that can't be made", content([THEME], [{ ...BUTTON, description: "" }]), "mob", "button"],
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
  it("makes a cell by every step, with the concept art found among the sources", async () => {
    const drawn = join(root, "drawn.png");
    await SHARP_PICTURE_FILES.write(drawn, blankPicture(200, 100, [140, 60, 40, 255]));
    const files: string[][] = [];
    const ai: AiJobs = {
      run(request) {
        files.push([...(request.todos[0]?.files ?? [])]);
        return Promise.resolve([{ files: [drawn], output: null, seed: 1 }]);
      },
    };
    const maker = uiKitMaker({ contentRoot: root, sources: join(root, "sources") }, ai, SHARP_PICTURE_FILES);
    expect(maker.grid).toBe(UI_KIT_GRID);
    expect(maker.folder).toBe(join(root, UI_KITS_FOLDER));
    expect(maker.preview).toBe("normal.webp");
    const wanted = UI_KIT_GRID_OF.cellFrom(content(), "mob", "button");
    const places = { folder: join(root, "cell"), steps: join(root, "steps"), shared: root };
    await maker.make({ row: "mob", column: "button", from: wanted && "from" in wanted ? wanted.from : null }, places, () => undefined);
    expect(files[0]?.[1]).toBe(join(root, "sources", THEME.conceptArt));
    expect(JSON.parse(await readFile(join(places.folder, "piece.json"), "utf8"))).toMatchObject({ scaling: "nine-slice", looks: ["normal", "hover"] });
  });
});
