import type { Blender } from "./blender.ts";
import { runProcess } from "./runProcess.ts";
import type { RunProcess } from "./runProcess.ts";

/** Gets something ready the first time it is asked for, telling what it does, and gives where it is. */
export type Ready = (say: (line: string) => void) => Promise<string>;

/**
 * The Blender program, run in the background with a script, with its own private folder of extensions
 * (MPFB) and of the Python packages the scripts import (SciPy, Pillow), so it never touches a Blender the
 * developer uses themselves. Blender's Python reads the environment's PYTHONPATH only when told to.
 */
export class PrivateBlender implements Blender {
  private readonly executable: Ready;
  private readonly resources: Ready;
  private readonly packages: Ready;
  private readonly runProcess: RunProcess;

  constructor(executable: Ready, resources: Ready, packages: Ready, run: RunProcess = runProcess) {
    this.executable = executable;
    this.resources = resources;
    this.packages = packages;
    this.runProcess = run;
  }

  async run(script: string, args: readonly string[], say: (line: string) => void): Promise<void> {
    const executable = await this.executable(say);
    const resources = await this.resources(say);
    const packages = await this.packages(say);
    const env = { BLENDER_USER_RESOURCES: resources, PYTHONPATH: packages };
    await this.runProcess(executable, ["--background", "--python-use-system-env", "--python-exit-code", "1", "--python", script, "--", ...args], env, say);
  }
}
