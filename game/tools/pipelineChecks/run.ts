// Checks the Python scripts that make the models (`pipeline/`): lint, types, and tests of what needs no Blender.
// CI runs it on a machine of its own (`npm run ci:pipeline`). It is no part of `npm run check`, so nobody needs Python for that.
import { readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { runProcess } from "../../admin/blender/runProcess.ts";
import { checksOf, pass } from "./checks.ts";

const PIPELINE = resolve(import.meta.dirname, "../../../pipeline");
/** A Python with the scripts' packages and the checkers, apart from the machine's own. */
const OWN_PYTHON = resolve(import.meta.dirname, "../../node_modules/.cache/pipeline-checks");
const PYTHON = join(OWN_PYTHON, "bin", "python");

const say = (line: string): void => console.log(line);
await runProcess("python3", ["-m", "venv", OWN_PYTHON], {}, say);
await runProcess(PYTHON, ["-m", "pip", "install", "--quiet", "--disable-pip-version-check", "--requirement", join(PIPELINE, "checks", "requirements.txt")], {}, say);

const testFolders = readdirSync(join(PIPELINE, "checks", "tests"), { withFileTypes: true }).filter((entry) => entry.isDirectory()).map(({ name }) => name);
if (!(await pass(checksOf(PIPELINE, PYTHON, testFolders), PYTHON, runProcess, say))) process.exitCode = 1;
