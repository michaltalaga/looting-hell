import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { steerOf } from "../../editor/grids.ts";
import { isJsonObject, textOf } from "../../editor/json.ts";
import type { Json } from "../../editor/json.ts";
import { NORMAL } from "./kitStep.ts";
import type { PieceStep, PieceStyle, PieceWork } from "./kitStep.ts";
import type { Picture } from "./picture.ts";
import type { PictureFiles } from "./pictureFiles.ts";
import { uiComponentOf } from "./uiComponents.ts";
import type { UiComponent } from "./uiComponents.ts";

/** The file each look of a piece is written to in its folder, as the game reads it. */
export const PIECE_EXTENSION = ".webp";
/** What the game is told about a piece: how to fit it to any size and what colours to write in on it. */
export const PIECE_FILE = "piece.json";

/** Where a piece's files go: the game's folder for it, and the user's cache for the pictures each step left. */
export interface PieceFolders {
  readonly folder: string;
  readonly steps: string;
}

/**
 * Makes one piece of a warband's UI kit from what the page sent (the warband's words and the
 * component, as `{ look, component }`, steered where it wasn't right): runs the steps for such a component in order, keeps each step's pictures in the
 * steps folder, and writes the piece's looks and its note for the game.
 */
export async function makePiece(from: Json, folders: PieceFolders, stepsFor: (component: UiComponent) => readonly PieceStep[], files: PictureFiles, say: (line: string) => void): Promise<void> {
  let work = startingWork(from);
  const steps = stepsFor(work.component);
  await Promise.all([mkdir(folders.folder, { recursive: true }), mkdir(folders.steps, { recursive: true })]);
  for (const [index, step] of steps.entries()) {
    say(`Step ${index + 1} of ${steps.length}: ${step.id}`);
    work = await step.run(work, say);
    for (const [look, picture] of work.pictures) await files.write(join(folders.steps, `${index + 1}-${step.id}${look === NORMAL ? "" : `-${look}`}.png`), picture);
  }
  await writePiece(work, folders.folder, files);
}

function startingWork(from: Json): PieceWork {
  const look = isJsonObject(from) ? from["look"] : undefined;
  if (!isJsonObject(from) || !isJsonObject(look)) throw new Error("A piece is made from a warband's words and a component");
  const style: PieceStyle = { material: textOf(look["material"]), mood: textOf(look["mood"]), seed: typeof look["seed"] === "number" ? look["seed"] : 0 };
  return { component: uiComponentOf(from["component"] ?? null), style, steer: steerOf(from), pictures: new Map(), colours: null, margin: 0, tip: null };
}

async function writePiece(work: PieceWork, folder: string, files: PictureFiles): Promise<void> {
  const normal = work.pictures.get(NORMAL);
  if (!normal) throw new Error("The steps made no picture");
  for (const [look, picture] of work.pictures) await files.write(join(folder, `${look}${PIECE_EXTENSION}`), picture);
  await writeFile(join(folder, PIECE_FILE), `${JSON.stringify(noteOf(work, normal), null, 2)}\n`);
}

/** The piece as the game fits it: its corners and how far it reaches past what wears it are counted from its picture's edge, with the margin round it. */
function noteOf({ component, pictures, colours, margin, tip }: PieceWork, normal: Picture): Json {
  const corner = (size: number) => (component.scaling === "nine-slice" ? size + margin : 0);
  return {
    scaling: component.scaling,
    width: normal.width,
    height: normal.height,
    cornerWidth: corner(component.cornerWidth),
    cornerHeight: corner(component.cornerHeight),
    reach: component.reach + margin,
    paper: colours?.paper ?? null,
    ink: colours?.ink ?? null,
    accent: colours?.accent ?? null,
    ...(tip ? { tip: [tip.x, tip.y] } : {}),
    looks: [...pictures.keys()],
  };
}
