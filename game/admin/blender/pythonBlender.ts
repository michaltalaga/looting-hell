import type { Blender } from "./blender.ts";
import { runProcess } from "./runProcess.ts";

/**
 * Blender as a Python module (bpy) inside a Python of its own, as a cloud session has it: the command
 * runs the script with its arguments. `resources` is where its extensions, such as MPFB, are.
 */
export class PythonBlender implements Blender {
  private readonly command: readonly string[];
  private readonly resources: string | null;

  constructor(command: readonly string[], resources: string | null) {
    this.command = command;
    this.resources = resources;
  }

  run(script: string, args: readonly string[], say: (line: string) => void): Promise<void> {
    const [program = "", ...rest] = this.command;
    return runProcess(program, [...rest, script, ...args], this.resources ? { BLENDER_USER_RESOURCES: this.resources } : {}, say);
  }
}
