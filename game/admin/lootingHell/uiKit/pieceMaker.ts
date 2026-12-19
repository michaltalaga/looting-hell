import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { steerOf } from "../../editor/grids.ts";
import { asArray, isJsonObject, textOf } from "../../editor/json.ts";
import type { Json } from "../../editor/json.ts";
import { NORMAL } from "./kitStep.ts";
import type { PieceStep, PieceStyle, PieceWork } from "./kitStep.ts";
import type { PictureFiles } from "./pictureFiles.ts";
import { uiComponentOf } from "./uiComponents.ts";

/** The file each look of a piece is written to in its folder, as the game reads it. */
export const PIECE_EXTENSION = ".webp";
/** What the game is told about a piece: how to fit it to any size and what colour to write on it. */
export const PIECE_FILE = "piece.json";

/** Where a piece's files go: the game's folder for it, and the user's cache for the pictures each step left. */
export interface PieceFolders {
  readonly folder: string;
  readonly steps: string;
}

/**
 * Makes one piece of a warband's UI kit from what the page sent (the theme's style and the
 * component, as `{ theme, component }`, steered where it wasn't right): runs the steps in order, keeps each step's pictures in the
 * steps folder, and writes the piece's looks and its note for the game.
 */
export async function makePiece(from: Json, folders: PieceFolders, steps: readonly PieceStep[], files: PictureFiles, conceptArtFile: (path: string) => string | null, say: (line: string) => void): Promise<void> {
  let work = startingWork(from, conceptArtFile);
  await Promise.all([mkdir(folders.folder, { recursive: true }), mkdir(folders.steps, { recursive: true })]);
  for (const [index, step] of steps.entries()) {
    say(`Step ${index + 1} of ${steps.length}: ${step.id}`);
    work = await step.run(work, say);
    for (const [look, picture] of work.pictures) await files.write(join(folders.steps, `${index + 1}-${step.id}${look === NORMAL ? "" : `-${look}`}.png`), picture);
  }
  await writePiece(work, folders.folder, files);
}

function startingWork(from: Json, conceptArtFile: (path: string) => string | null): PieceWork {
  if (!isJsonObject(from) || !isJsonObject(from["theme"])) throw new Error("A piece is made from a warband's art and a component");
  const theme = from["theme"];
  const conceptArt = textOf(theme["conceptArt"]);
  const style: PieceStyle = {
    conceptArt: conceptArt ? conceptArtFile(conceptArt) : null,
    styleWords: asArray(theme["styleWords"]).map((word) => textOf(word)).filter(Boolean),
    palette: asArray(theme["palette"]).map((colour) => textOf(colour)),
    seed: typeof theme["seed"] === "number" ? theme["seed"] : 0,
  };
  return { component: uiComponentOf(from["component"] ?? null), style, steer: steerOf(from), pictures: new Map(), ink: null };
}

async function writePiece(work: PieceWork, folder: string, files: PictureFiles): Promise<void> {
  const normal = work.pictures.get(NORMAL);
  if (!normal) throw new Error("The steps made no picture");
  for (const [look, picture] of work.pictures) await files.write(join(folder, `${look}${PIECE_EXTENSION}`), picture);
  const { component } = work;
  const note = { scaling: component.scaling, shape: component.shape, width: normal.width, height: normal.height, border: component.border, ink: work.ink, looks: [...work.pictures.keys()] };
  await writeFile(join(folder, PIECE_FILE), `${JSON.stringify(note, null, 2)}\n`);
}
