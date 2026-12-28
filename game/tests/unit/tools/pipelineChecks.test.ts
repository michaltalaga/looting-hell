import { describe, expect, it } from "vitest";
import type { RunProcess } from "../../../admin/blender/runProcess.ts";
import { checksOf, pass } from "../../../tools/pipelineChecks/checks.ts";

const CHECKS = checksOf("/pipeline", "/python", ["camp", "sculpt"]);

/** Runs nothing, notes what it was asked for, and fails at one module. */
function runs(failing?: string) {
  const asked: string[] = [];
  const run: RunProcess = (_, [, module = "", ...args]) => {
    asked.push([module, ...args].join(" "));
    return module === failing ? Promise.reject(new Error("found something")) : Promise.resolve();
  };
  return { asked, run };
}

describe("the checks of the pipeline's scripts", () => {
  it("test each folder by itself", async () => {
    const { asked, run } = runs();
    expect(await pass(CHECKS, "/python", run, () => {})).toBe(true);
    expect(asked.filter((each) => each.startsWith("pytest"))).toEqual(["pytest /pipeline/checks/tests/camp", "pytest /pipeline/checks/tests/sculpt"]);
  });

  it("all run and are told of when one finds something, and don't pass", async () => {
    const { asked, run } = runs("ruff");
    const said: string[] = [];
    expect(await pass(CHECKS, "/python", run, (line) => said.push(line))).toBe(false);
    expect(asked).toHaveLength(CHECKS.length);
    expect(said).toHaveLength(CHECKS.length);
  });
});
