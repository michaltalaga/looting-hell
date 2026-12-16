import type { Blender } from "./blender.ts";
import { runProcess } from "./runProcess.ts";
import type { RunProcess } from "./runProcess.ts";

/** Gets something ready the first time it is asked for, telling what it does, and gives where it is. */
export type Ready = (say: (line: string) => void) => Promise<string>;

/**
 * The Blender program, run in the background with a script, and with its own private folder of
 * extensions (MPFB), so it never touches a Blender the developer uses themselves.
 */
export class PrivateBlender implements Blender {
  private readonly executable: Ready;
  private readonly resources: Ready;
  private readonly runProcess: RunProcess;

  constructor(executable: Ready, resources: Ready, run: RunProcess = runProcess) {
    this.executable = executable;
    this.resources = resources;
    this.runProcess = run;
  }

  async run(script: string, args: readonly string[], say: (line: string) => void): Promise<void> {
    const executable = await this.executable(say);
    const resources = await this.resources(say);
    await this.runProcess(executable, ["--background", "--python-exit-code", "1", "--python", script, "--", ...args], { BLENDER_USER_RESOURCES: resources }, say);
  }
}
