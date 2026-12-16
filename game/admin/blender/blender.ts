/** Runs a Python script inside Blender, telling each line it prints. Fails with the last lines it printed. */
export interface Blender {
  run(script: string, args: readonly string[], say: (line: string) => void): Promise<void>;
}
