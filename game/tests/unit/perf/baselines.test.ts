import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { baselineFor, MissingBaseline, savedBaseline } from "../../perf/baselines.ts";
import type { Measurement } from "../../perf/measurement.ts";

const SAVED: Measurement = { drawCalls: 40, triangles: 100_000, frameCpuMs: 4, makingReadyMs: 900, shaderPrograms: 10, bytesLoaded: 5_000_000, speedTestMs: 20 };
const MEASURED: Measurement = { ...SAVED, drawCalls: 41, frameCpuMs: 4.123456 };

let folder: string;
const fileOf = (name: string) => join(folder, `${name}.json`);
const saved = async (name: string) => JSON.parse(await readFile(fileOf(name), "utf8")) as Measurement;

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), "perf-baselines-"));
  await writeFile(fileOf("battle"), JSON.stringify(SAVED));
});

afterEach(async () => {
  await rm(folder, { recursive: true, force: true });
});

describe("the baseline a scenario is held to", () => {
  it("is the saved one, left as it was, when snapshots aren't being updated", async () => {
    for (const update of ["missing", "none"] as const) {
      expect(await baselineFor("battle", MEASURED, update, folder)).toEqual(SAVED);
      expect(await saved("battle")).toEqual(SAVED);
    }
  });

  it("becomes the new measurement, rounded to hundredths, when snapshots are updated", async () => {
    for (const update of ["all", "changed"] as const) {
      expect(await baselineFor("battle", MEASURED, update, folder)).toEqual(MEASURED);
      expect(await saved("battle")).toEqual({ ...MEASURED, frameCpuMs: 4.12 });
    }
  });

  it("is written from the measurement where none was saved, outside CI", async () => {
    expect(await baselineFor("new", MEASURED, "missing", folder)).toEqual(MEASURED);
    expect((await saved("new")).drawCalls).toBe(MEASURED.drawCalls);
  });

  it("is refused where none was saved in CI, which never writes one", async () => {
    await expect(baselineFor("new", MEASURED, "none", folder)).rejects.toThrow(MissingBaseline);
  });
});

describe("a saved baseline read on its own", () => {
  it("is the committed one", async () => {
    expect(await savedBaseline("battle", folder)).toEqual(SAVED);
  });

  it("is refused where none is committed", async () => {
    await expect(savedBaseline("new", folder)).rejects.toThrow(MissingBaseline);
  });
});
