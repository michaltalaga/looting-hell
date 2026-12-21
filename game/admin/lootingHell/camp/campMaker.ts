import { copyFile, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AiJobs } from "../../ai/aiJobs.ts";
import type { Blender } from "../../blender/blender.ts";
import { steerOf } from "../../editor/grids.ts";
import { asArray, isJsonObject, textOf } from "../../editor/json.ts";
import type { Json, JsonObject } from "../../editor/json.ts";
import type { CellMaker } from "../../editor/server/gridsApi.ts";
import { sourceFile } from "../../editor/server/sourcesApi.ts";
import type { PictureFiles } from "../uiKit/pictureFiles.ts";
import { keyOf } from "../sources/aiSources.ts";
import type { CampDesign } from "./campDesign.ts";
import type { CampPiece, CampStep, CampWork } from "./campStep.ts";
import { CUT_OUT_STEP } from "./steps/cutOutStep.ts";
import { GUIDE_STEP } from "./steps/guideSteps.ts";
import { cleanStep, meshStep } from "./steps/modelSteps.ts";
import { paintStep } from "./steps/paintStep.ts";

/** Where the game keeps the camps made for the warbands, inside its folder: bundled with it, and committed with the content they were made from. */
export const CAMPS_FOLDER = "src/themes/lootingHell/camps";
/** The files of a made piece, as the game reads them: its picture, what the game is told about it, and a building's 3D model. */
export const PIECE_FILES = { picture: "picture.webp", note: "piece.json", model: "building.glb" } as const;

/**
 * One way of making camps' pieces: the steps that make each piece, and the files it leaves for the
 * game in the piece's folder.
 */
export interface CampRecipe {
  readonly recipe: string;
  steps(piece: CampPiece): readonly CampStep[];
  write(work: CampWork, folder: string): Promise<void>;
}

/** Painted camps' steps: the guide, AI's painting over it, and a standing piece (the fire, a building, clutter) cut out of its plain background. */
export function paintedRecipe(design: CampDesign, ai: AiJobs, files: PictureFiles): CampRecipe {
  const paint = paintStep(ai, files, (input) => keyOf("camp", input));
  return {
    recipe: design.recipe,
    steps: (piece) => (piece.kind === "ground" ? [GUIDE_STEP, paint] : [GUIDE_STEP, paint, CUT_OUT_STEP]),
    async write(work, folder) {
      const picture = work.picture;
      if (!picture) throw new Error("The steps made no picture");
      await files.write(join(folder, PIECE_FILES.picture), picture);
      await writeFile(join(folder, PIECE_FILES.note), `${JSON.stringify(noteOf(work.piece, picture, work.foot), null, 2)}\n`);
    },
  };
}

/** What the game is told about a painted piece: the ground's layout, or a standing piece's size and foot, clutter saying it is clutter. */
function noteOf(piece: CampPiece, picture: { readonly width: number; readonly height: number }, foot: CampWork["foot"]): JsonObject {
  if (piece.kind === "ground") return { layout: { aspect: piece.layout.aspect, horizon: piece.layout.horizon } };
  const standing = { width: picture.width, height: picture.height, footX: foot?.x ?? 0.5, footY: foot?.y ?? 1 };
  return piece.kind === "clutter" ? { kind: "clutter", ...standing } : standing;
}

/** 3D camps' steps: each building painted and cut out as for a painted camp, made a 3D model by AI, and cleaned for the game in Blender. */
export function modelledRecipe(design: CampDesign, ai: AiJobs, files: PictureFiles, blender: Blender, scripts: string): CampRecipe {
  const jobKey = (input: unknown) => keyOf("camp", input);
  return {
    recipe: design.recipe,
    steps: (piece) => (piece.kind !== "building" ? [] : [GUIDE_STEP, paintStep(ai, files, jobKey), CUT_OUT_STEP, meshStep(ai, files, jobKey), cleanStep(blender, scripts)]),
    async write(work, folder) {
      if (!work.picture || !work.model) throw new Error("The steps made no 3D model");
      await files.write(join(folder, PIECE_FILES.picture), work.picture);
      await copyFile(work.model, join(folder, PIECE_FILES.model));
    },
  };
}

/** Where the camp maker writes into the checkout, and finds the files pieces are made from (the concept art). */
export interface CampFolders {
  readonly contentRoot: string;
  readonly sources: string;
}

/**
 * Makes a camp grid's cells: each warband's ground, fire, buildings and clutter, by the steps of the recipe its cell
 * names, leaving a picture of each step.
 */
export function campMaker(design: CampDesign, folders: CampFolders, recipe: CampRecipe, files: PictureFiles): CellMaker {
  return {
    grid: design.grid,
    folder: join(folders.contentRoot, CAMPS_FOLDER, design.models ? "models" : "painted"),
    preview: PIECE_FILES.picture,
    ...(design.models ? { model: PIECE_FILES.model } : {}),
    async make(order, places, say) {
      const from = isJsonObject(order.from) ? order.from : {};
      if (textOf(from["recipe"]) !== recipe.recipe) throw new Error(`Camps made as "${textOf(from["recipe"])}" can't be made here: ${recipe.recipe} can`);
      let work = startingWork(from, (path) => sourceFile(folders.sources, path));
      const steps = recipe.steps(work.piece);
      const scratch = await mkdtemp(join(tmpdir(), "looting-hell-camp-"));
      try {
        await Promise.all([mkdir(places.folder, { recursive: true }), mkdir(places.steps, { recursive: true })]);
        for (const [index, step] of steps.entries()) {
          say(`Step ${index + 1} of ${steps.length}: ${step.id}`);
          work = await step.run(work, say, scratch);
          if (work.picture) await files.write(join(places.steps, `${index + 1}-${step.id}.png`), work.picture);
        }
        await recipe.write(work, places.folder);
      } finally {
        await rm(scratch, { recursive: true, force: true });
      }
    },
  };
}

function startingWork(from: JsonObject, conceptArtFile: (path: string) => string | null): CampWork {
  const style = isJsonObject(from["style"]) ? from["style"] : {};
  const owner = isJsonObject(from["owner"]) ? from["owner"] : {};
  const conceptArt = textOf(style["conceptArt"]);
  return {
    piece: pieceFrom(from["piece"]),
    owner: { name: textOf(owner["name"]), tagline: textOf(owner["tagline"]), look: textOf(owner["look"]) },
    style: { conceptArt: conceptArt ? conceptArtFile(conceptArt) : null, styleWords: asArray(style["styleWords"]).map((word) => textOf(word)).filter(Boolean), seed: typeof style["seed"] === "number" ? style["seed"] : 0 },
    steer: steerOf(from),
    picture: null,
    foot: null,
    model: null,
  };
}

function pieceFrom(value: Json | undefined): CampPiece {
  if (!isJsonObject(value)) throw new Error("A camp's piece is its ground, its fire, one of its buildings or a thing of its clutter");
  if (value["kind"] === "ground") {
    const layout = value["layout"];
    if (!isJsonObject(layout) || typeof layout["aspect"] !== "number" || typeof layout["horizon"] !== "number") throw new Error("The camp's ground needs its layout");
    return { kind: "ground", layout: { aspect: layout["aspect"], horizon: layout["horizon"] } };
  }
  if (value["kind"] === "fire") return { kind: "fire" };
  const [id, name] = [textOf(value["id"]), textOf(value["name"])];
  if (!id || !name) throw new Error("A building or a thing of clutter needs its id and name");
  return value["kind"] === "clutter" ? { kind: "clutter", id, name } : { kind: "building", id, name, kindName: textOf(value["kindName"]) };
}
