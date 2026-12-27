import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { PieceStep } from "../../../../admin/lootingHell/uiKit/kitStep.ts";
import { withNormal } from "../../../../admin/lootingHell/uiKit/kitStep.ts";
import { blankPicture, pixelAt } from "../../../../admin/lootingHell/uiKit/picture.ts";
import { PIECE_FILE, makePiece } from "../../../../admin/lootingHell/uiKit/pieceMaker.ts";
import { SHARP_PICTURE_FILES } from "../../../../admin/lootingHell/uiKit/sharpPictureFiles.ts";

const COMPONENT = { id: "button", name: "Button", description: "a button", madeOf: "button", scaling: "nine-slice", shape: "rectangle", width: 48, height: 24, cornerWidth: 8, cornerHeight: 4, reach: 3, states: { hover: true, pressed: false, disabled: true } };
const LOOK = { material: "torn parchment", mood: "grim", seed: 5 };
const COLOURS = { paper: "#abcdef", ink: "#123456", accent: "#654321" };

/** Steps that leave a mark of their own, and the work each one saw. */
function markingSteps(seen: unknown[]): PieceStep[] {
  const step = (id: string, shade: number, looks: readonly string[] = []): PieceStep => ({
    id,
    run(work) {
      seen.push(work);
      const picture = blankPicture(4, 2, [shade, shade, shade, 255]);
      const done = withNormal(work, picture);
      return Promise.resolve({ ...done, pictures: new Map([...done.pictures, ...looks.map((look) => [look, picture] as const)]), colours: id === "last" ? COLOURS : work.colours, margin: work.margin + 5 });
    },
  });
  return [step("first", 10), step("last", 200, ["hover"])];
}

let root: string;
beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "piece-maker-"));
});
afterEach(() => rm(root, { recursive: true, force: true }));

describe("making a piece", () => {
  it("runs the steps in order from the warband's words and the component, keeping each step's pictures", async () => {
    const seen: unknown[] = [];
    const lines: string[] = [];
    const folders = { folder: join(root, "piece"), steps: join(root, "steps") };
    await makePiece({ look: LOOK, component: COMPONENT }, folders, () => markingSteps(seen), SHARP_PICTURE_FILES, (line) => lines.push(line));
    expect(seen).toHaveLength(2);
    expect(seen[0]).toMatchObject({ style: LOOK, component: { id: "button", states: ["hover", "disabled"] }, steer: { note: "", variation: 0 } });
    expect(lines).toEqual(["Step 1 of 2: first", "Step 2 of 2: last"]);
    expect((await readdir(folders.steps)).sort()).toEqual(["1-first.png", "2-last-hover.png", "2-last.png"]);
    expect(pixelAt(await SHARP_PICTURE_FILES.read(join(folders.steps, "1-first.png")), 0, 0)).toEqual([10, 10, 10, 255]);
  });

  it("gives the steps how the piece was steered, when it wasn't right", async () => {
    const seen: unknown[] = [];
    await makePiece({ look: LOOK, component: COMPONENT, steer: { note: "more rust", variation: 3 } }, { folder: join(root, "p"), steps: join(root, "s") }, () => markingSteps(seen), SHARP_PICTURE_FILES, () => undefined);
    expect(seen[0]).toMatchObject({ steer: { note: "more rust", variation: 3 } });
  });

  it("writes each look and a note telling the game how to fit it, its margin counted in, and what to write in", async () => {
    const folders = { folder: join(root, "piece"), steps: join(root, "steps") };
    await makePiece({ look: LOOK, component: COMPONENT }, folders, () => markingSteps([]), SHARP_PICTURE_FILES, () => undefined);
    expect((await readdir(folders.folder)).sort()).toEqual(["hover.webp", "normal.webp", PIECE_FILE]);
    expect(JSON.parse(await readFile(join(folders.folder, PIECE_FILE), "utf8"))).toEqual({ scaling: "nine-slice", width: 4, height: 2, cornerWidth: 18, cornerHeight: 14, reach: 13, ...COLOURS, looks: ["normal", "hover"] });
  });

  it("notes where a piece points, for one that points at things", async () => {
    const folders = { folder: join(root, "p"), steps: join(root, "s") };
    const pointing: PieceStep = { id: "point", run: (work) => Promise.resolve({ ...withNormal(work, blankPicture(4, 2, [9, 9, 9, 255])), tip: { x: 1, y: 0 } }) };
    await makePiece({ look: LOOK, component: { ...COMPONENT, madeOf: "pointer", scaling: "fixed", shape: "arrow" } }, folders, () => [pointing], SHARP_PICTURE_FILES, () => undefined);
    expect(JSON.parse(await readFile(join(folders.folder, PIECE_FILE), "utf8"))).toMatchObject({ scaling: "fixed", tip: [1, 0] });
  });

  it("starts from seed 0 where none is given, and gives a piece scaled whole no corners", async () => {
    const seen: unknown[] = [];
    const folders = { folder: join(root, "p"), steps: join(root, "s") };
    await makePiece({ look: { material: "wax" }, component: { ...COMPONENT, scaling: "whole" } }, folders, () => markingSteps(seen), SHARP_PICTURE_FILES, () => undefined);
    expect(seen[0]).toMatchObject({ style: { material: "wax", mood: "", seed: 0 } });
    expect(JSON.parse(await readFile(join(folders.folder, PIECE_FILE), "utf8"))).toMatchObject({ cornerWidth: 0, cornerHeight: 0, reach: 13 });
  });

  it("refuses to start without words and a component that can be made, and fails when the steps make no picture", async () => {
    const folders = { folder: join(root, "p"), steps: join(root, "s") };
    const make = (from: Parameters<typeof makePiece>[0], steps: readonly PieceStep[] = []) => makePiece(from, folders, () => steps, SHARP_PICTURE_FILES, () => undefined);
    await expect(make(null)).rejects.toThrow();
    await expect(make({ component: COMPONENT })).rejects.toThrow();
    await expect(make({ look: LOOK, component: { ...COMPONENT, description: " " } })).rejects.toThrow();
    await expect(make({ look: LOOK, component: COMPONENT })).rejects.toThrow();
  });
});
