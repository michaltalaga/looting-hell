import { createHash } from "node:crypto";
import { copyFile, mkdir, mkdtemp, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, extname, join } from "node:path";
import type { AiJobs } from "../../ai/aiJobs.ts";
import { noteSource, sourceFile } from "../../editor/server/sourcesApi.ts";
import { PICTURE_MODEL, keyOf, today } from "../sources/aiSources.ts";

/** What a picture is drawn from: its prompt, what to keep out of it, its size and seed. */
export interface PictureInput {
  readonly prompt: string;
  readonly negativePrompt: string;
  readonly width: number;
  readonly height: number;
  readonly seed: number;
}

/** The folder in the sources a fighter's files are kept in, as a path the sources know. */
export function fighterSources(warbandId: string, typeId: string): string {
  return `fighters/${warbandId}-${typeId}`;
}

/**
 * A picture AI drew, kept in the sources with a note of how (it may go into the game), named after what
 * it was drawn from: drawn once, and used again whenever the same is asked for. Gives its path in the sources.
 */
export async function keptPicture(ai: AiJobs, sources: string, folder: string, what: string, input: PictureInput, say: (line: string) => void): Promise<string> {
  const path = `${folder}/${what}-${createHash("sha256").update(JSON.stringify(input)).digest("hex").slice(0, 12)}.png`;
  const file = sourceFile(sources, path);
  if (!file) throw new Error(`A picture can't be kept as ${path}`);
  if (await isFile(file)) {
    say(`Using the ${what} drawn before.`);
    return path;
  }
  const scratch = await mkdtemp(join(tmpdir(), "looting-hell-picture-"));
  try {
    const [result] = await ai.run({ kind: "image.generate", model: PICTURE_MODEL.name, todos: [{ input: { ...input } }], tags: ["fighters", what], key: keyOf(what, input) }, scratch, say);
    if (!result || "failed" in result) throw new Error(`The ${what} wasn't drawn: ${result && "failed" in result ? result.failed : "no result"}`);
    const drawn = result.files.find((name) => [".png", ".jpg", ".jpeg", ".webp"].includes(extname(name).toLowerCase()));
    if (!drawn) throw new Error(`The ${what} job made no picture`);
    await mkdir(dirname(file), { recursive: true });
    await copyFile(drawn, file);
    await noteSource(sources, path, { made: today(), by: "tAIverns", model: PICTURE_MODEL.name, licence: PICTURE_MODEL.licence, ...input });
    return path;
  } finally {
    await rm(scratch, { recursive: true, force: true });
  }
}

async function isFile(path: string): Promise<boolean> {
  try {
    return (await stat(path)).isFile();
  } catch {
    return false;
  }
}
