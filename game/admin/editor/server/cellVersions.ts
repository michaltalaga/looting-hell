import { cp, mkdir, readFile, readdir, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { steerOf } from "../grids.ts";
import type { CellVersion } from "../grids.ts";
import type { Json } from "../json.ts";
import { madeState } from "../madeFiles.ts";

/** What a version holds: the cell's files, the pictures of its steps, and what it was made from. */
const FILES = "files";
const STEPS = "steps";
const FROM_FILE = "from.json";
/** Which version is in use, in a cell's folder of versions. */
const IN_USE_FILE = "in-use.json";
const MAKING = ".making";
/** The step pictures of the last make that failed, kept to see which step failed. */
const FAILED_STEPS = "failed-steps";

/** Where one version's files and step pictures go while it is made. */
export interface VersionPlaces {
  readonly id: string;
  readonly files: string;
  readonly steps: string;
}

/** A cell as it is now: its folder, its step pictures, and what it was made from (undefined if never made). */
export interface CellNow {
  readonly folder: string;
  readonly steps: string;
  readonly from: Json | undefined;
}

/**
 * One cell's versions on this machine, in the user's cache and never committed: every make kept in a
 * numbered folder of its own with its files, its step pictures and what it was made from, so one made
 * earlier can be put back in use.
 */
export class CellVersions {
  private readonly folder: string;

  /** The cell's own folder of versions. */
  constructor(folder: string) {
    this.folder = folder;
  }

  /**
   * Keeps the cell as it is now as its first version, in use, where it has none yet: one made before
   * versions were kept, or committed, is then never lost to a try.
   */
  async keepFirst(now: CellNow): Promise<void> {
    if (now.from === undefined || (await this.ids()).length > 0 || !(await isFolder(now.folder))) return;
    const places = await this.start();
    await cp(now.folder, places.files, { recursive: true });
    if (await isFolder(now.steps)) await cp(now.steps, places.steps, { recursive: true });
    await this.finish(places, now.from);
    await this.markInUse(places.id);
  }

  /** Makes a new version: the next number, made by `make` into its places, kept only once it is whole. */
  async make(from: (id: number) => Json, make: (places: VersionPlaces, from: Json) => Promise<void>): Promise<{ readonly id: string; readonly from: Json }> {
    const places = await this.start();
    const made = from(Number(places.id));
    try {
      await make(places, made);
      await this.finish(places, made);
      return { id: places.id, from: made };
    } catch (error) {
      await rm(join(this.folder, FAILED_STEPS), { recursive: true, force: true });
      await rename(places.steps, join(this.folder, FAILED_STEPS));
      throw error;
    } finally {
      await rm(join(this.folder, `${places.id}${MAKING}`), { recursive: true, force: true });
    }
  }

  /** The step pictures of the last make that failed, if one did. */
  async lastFailedSteps(): Promise<string | null> {
    const folder = join(this.folder, FAILED_STEPS);
    return (await isFolder(folder)) ? folder : null;
  }

  /** The versions, newest first, each marked in use where the cell now is the one it holds. */
  async list(cellFrom: Json | undefined): Promise<CellVersion[]> {
    const inUse = await this.inUse(cellFrom);
    const ids = (await this.ids()).reverse();
    return Promise.all(ids.map(async (id) => ({ id, note: steerOf(await this.fromOf(id)).note, inUse: id === inUse })));
  }

  /** The version the cell now is: the one last put in use, while the cell is still made from what it was. */
  async inUse(cellFrom: Json | undefined): Promise<string | null> {
    const marked = await readText(join(this.folder, IN_USE_FILE));
    if (!marked || !(await this.ids()).includes(marked)) return null;
    return madeState(await this.fromOf(marked), cellFrom) === "current" ? marked : null;
  }

  /** Where a version's files are, or null for no such version. */
  async filesOf(id: string): Promise<string | null> {
    return (await this.ids()).includes(id) ? join(this.folder, id, FILES) : null;
  }

  /** Where a version's step pictures are. */
  stepsOf(id: string): string {
    return join(this.folder, id, STEPS);
  }

  async fromOf(id: string): Promise<Json> {
    return JSON.parse(await readFile(join(this.folder, id, FROM_FILE), "utf8")) as Json;
  }

  async markInUse(id: string): Promise<void> {
    await writeFile(join(this.folder, IN_USE_FILE), JSON.stringify(id));
  }

  /** The versions' numbers, oldest first. */
  private async ids(): Promise<string[]> {
    return (await numbered(this.folder)).filter((entry) => !entry.making).map((entry) => String(entry.number));
  }

  /** Starts the next version's folder, numbered past every one there, half made ones too. */
  private async start(): Promise<VersionPlaces> {
    const next = Math.max(0, ...(await numbered(this.folder)).map((entry) => entry.number)) + 1;
    const making = join(this.folder, `${next}${MAKING}`);
    const places = { id: String(next), files: join(making, FILES), steps: join(making, STEPS) };
    await mkdir(places.files, { recursive: true });
    await mkdir(places.steps, { recursive: true });
    return places;
  }

  private async finish(places: VersionPlaces, from: Json): Promise<void> {
    const making = join(this.folder, `${places.id}${MAKING}`);
    await writeFile(join(making, FROM_FILE), `${JSON.stringify(from, null, 2)}\n`);
    await rename(making, join(this.folder, places.id));
  }
}

async function numbered(folder: string): Promise<{ readonly number: number; readonly making: boolean }[]> {
  let names: string[];
  try {
    names = await readdir(folder);
  } catch {
    return [];
  }
  return names
    .map((name) => /^(\d+)(\.making)?$/.exec(name))
    .filter((match) => match !== null)
    .map((match) => ({ number: Number(match[1]), making: match[2] !== undefined }))
    .sort((a, b) => a.number - b.number);
}

async function isFolder(path: string): Promise<boolean> {
  try {
    await readdir(path);
    return true;
  } catch {
    return false;
  }
}

async function readText(file: string): Promise<string | null> {
  try {
    const value = JSON.parse(await readFile(file, "utf8")) as unknown;
    return typeof value === "string" ? value : null;
  } catch {
    return null;
  }
}
