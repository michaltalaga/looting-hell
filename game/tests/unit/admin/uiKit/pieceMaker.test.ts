import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { PieceStep } from "../../../../admin/lootingHell/uiKit/kitStep.ts";
import { withNormal } from "../../../../admin/lootingHell/uiKit/kitStep.ts";
import { blankPicture, pixelAt } from "../../../../admin/lootingHell/uiKit/picture.ts";
import { PIECE_FILE, makePiece } from "../../../../admin/lootingHell/uiKit/pieceMaker.ts";
import { SHARP_PICTURE_FILES } from "../../../../admin/lootingHell/uiKit/sharpPictureFiles.ts";

const COMPONENT = { id: "button", name: "Button", description: "a button", scaling: "nine-slice", shape: "rounded", width: 48, height: 24, border: 8, states: { hover: true, pressed: false, disabled: true } };
const THEME = { conceptArt: "concept.jpg", styleWords: ["ink", 3, ""], palette: ["#000000", "#ffffff"], seed: 5 };

/** Steps that leave a mark of their own, and the work each one saw. */
function markingSteps(seen: unknown[]): PieceStep[] {
  const step = (id: string, shade: number, looks: readonly string[] = []): PieceStep => ({
    id,
    run(work) {
      seen.push(work);
      const picture = blankPicture(4, 2, [shade, shade, shade, 255]);
      const done = withNormal(work, picture);
      return Promise.resolve({ ...done, pictures: new Map([...done.pictures, ...looks.map((look) => [look, picture] as const)]), ink: id === "last" ? "#123456" : work.ink });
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
  it("runs the steps in order from the theme's style and the component, keeping each step's pictures", async () => {
    const seen: unknown[] = [];
    const lines: string[] = [];
    const folders = { folder: join(root, "piece"), steps: join(root, "steps") };
    await makePiece({ theme: THEME, component: COMPONENT }, folders, markingSteps(seen), SHARP_PICTURE_FILES, (path) => `/sources/${path}`, (line) => lines.push(line));
    expect(seen).toHaveLength(2);
    expect(seen[0]).toMatchObject({ style: { conceptArt: "/sources/concept.jpg", styleWords: ["ink", "3"], palette: ["#000000", "#ffffff"], seed: 5 }, component: { id: "button", states: ["hover", "disabled"] }, steer: { note: "", variation: 0 } });
    expect(lines).toEqual(["Step 1 of 2: first", "Step 2 of 2: last"]);
    expect((await readdir(folders.steps)).sort()).toEqual(["1-first.png", "2-last-hover.png", "2-last.png"]);
    expect(pixelAt(await SHARP_PICTURE_FILES.read(join(folders.steps, "1-first.png")), 0, 0)).toEqual([10, 10, 10, 255]);
  });

  it("gives the steps how the piece was steered, when it wasn't right", async () => {
    const seen: unknown[] = [];
    await makePiece({ theme: THEME, component: COMPONENT, steer: { note: "more rust", variation: 3 } }, { folder: join(root, "p"), steps: join(root, "s") }, markingSteps(seen), SHARP_PICTURE_FILES, () => null, () => undefined);
    expect(seen[0]).toMatchObject({ steer: { note: "more rust", variation: 3 } });
  });

  it("writes each look and a note telling the game how to fit it and what ink to write in", async () => {
    const folders = { folder: join(root, "piece"), steps: join(root, "steps") };
    await makePiece({ theme: THEME, component: COMPONENT }, folders, markingSteps([]), SHARP_PICTURE_FILES, () => null, () => undefined);
    expect((await readdir(folders.folder)).sort()).toEqual(["hover.webp", "normal.webp", PIECE_FILE]);
    expect(JSON.parse(await readFile(join(folders.folder, PIECE_FILE), "utf8"))).toEqual({ scaling: "nine-slice", shape: "rounded", width: 4, height: 2, border: 8, ink: "#123456", looks: ["normal", "hover"] });
  });

  it("has a theme with no concept art go without, and a seedless theme start from 0", async () => {
    const seen: unknown[] = [];
    await makePiece({ theme: { palette: [] }, component: COMPONENT }, { folder: join(root, "p"), steps: join(root, "s") }, markingSteps(seen), SHARP_PICTURE_FILES, () => "never", () => undefined);
    expect(seen[0]).toMatchObject({ style: { conceptArt: null, styleWords: [], seed: 0 } });
  });

  it("refuses to start without a theme and a component that can be made, and fails when the steps make no picture", async () => {
    const folders = { folder: join(root, "p"), steps: join(root, "s") };
    const make = (from: Parameters<typeof makePiece>[0], steps: readonly PieceStep[] = []) => makePiece(from, folders, steps, SHARP_PICTURE_FILES, () => null, () => undefined);
    await expect(make(null)).rejects.toThrow();
    await expect(make({ component: COMPONENT })).rejects.toThrow();
    await expect(make({ theme: THEME, component: { ...COMPONENT, description: " " } })).rejects.toThrow();
    await expect(make({ theme: THEME, component: COMPONENT })).rejects.toThrow();
  });
});
