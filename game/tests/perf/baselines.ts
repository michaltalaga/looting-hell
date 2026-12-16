import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { FullConfig } from "@playwright/test";
import type { Measurement } from "./measurement.ts";

/** Where the baselines are committed. */
export const BASELINES_FOLDER = join(dirname(fileURLToPath(import.meta.url)), "baselines");

const fileOf = (name: string, folder: string): string => join(folder, `${name}.json`);

async function read(file: string): Promise<Measurement | null> {
  try {
    return JSON.parse(await readFile(file, "utf8")) as Measurement;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

/** Hundredths are finer than any frame time or count needs, and keep the file readable. */
const DECIMALS = 100;
const rounded = (_key: string, value: unknown): unknown => (typeof value === "number" ? Math.round(value * DECIMALS) / DECIMALS : value);

async function write(file: string, measured: Measurement): Promise<void> {
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, `${JSON.stringify(measured, rounded, 2)}\n`);
}

/** A scenario has no committed baseline, and this run may not write one (CI). */
export class MissingBaseline extends Error {
  constructor(name: string) {
    super(`No performance baseline for "${name}": run \`npm run perf\` outside CI and commit tests/perf/baselines/${name}.json.`);
  }
}

/**
 * The baseline a measurement is held to, written the way Playwright writes screenshots: `--update-snapshots`
 * rewrites it, a run outside CI writes a missing one, and CI never writes one, so an uncommitted baseline fails there.
 */
export async function baselineFor(name: string, measured: Measurement, update: FullConfig["updateSnapshots"], folder = BASELINES_FOLDER): Promise<Measurement> {
  const file = fileOf(name, folder);
  const saved = await read(file);
  if (update === "all" || update === "changed" || (saved === null && update === "missing")) {
    await write(file, measured);
    return measured;
  }
  if (saved === null) throw new MissingBaseline(name);
  return saved;
}

/** A scenario's committed baseline, which must exist. */
export async function savedBaseline(name: string, folder = BASELINES_FOLDER): Promise<Measurement> {
  const saved = await read(fileOf(name, folder));
  if (saved === null) throw new MissingBaseline(name);
  return saved;
}
