import type { RunProcess } from "../../admin/blender/runProcess.ts";

/** One look at the pipeline's scripts: a module of Python, and what it is told. */
export interface Check {
  readonly name: string;
  readonly module: string;
  readonly args: readonly string[];
}

/** What a checker's own notices would only hide the findings with. */
const PLAIN = { PYRIGHT_PYTHON_IGNORE_WARNINGS: "1" };

/** Every check there is of the scripts in this folder. Those of a folder see modules that others have by the same name, so each folder's tests are a run of their own. */
export const checksOf = (pipeline: string, python: string, testFolders: readonly string[]): readonly Check[] => [
  { name: "Lint", module: "ruff", args: ["check", pipeline] },
  { name: "Types", module: "pyright", args: ["--project", pipeline, "--pythonpath", python] },
  ...testFolders.map((folder) => ({ name: `Tests of ${folder}`, module: "pytest", args: [`${pipeline}/checks/tests/${folder}`] })),
];

/** Runs all checks at the same time, each to its end whatever the others find, and says whether all passed. */
export async function pass(checks: readonly Check[], python: string, run: RunProcess, say: (line: string) => void): Promise<boolean> {
  const passed = await Promise.all(
    checks.map(async ({ name, module, args }) => {
      const said: string[] = [];
      const ended = await run(python, ["-m", module, ...args], PLAIN, (line) => said.push(line)).then(() => true, () => false);
      say([`${name}: ${ended ? "passed" : "FAILED"}`, ...said.map((line) => `  ${line}`)].join("\n"));
      return ended;
    }),
  );
  return !passed.includes(false);
}
