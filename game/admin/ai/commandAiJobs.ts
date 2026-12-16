import { readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { AiJobs, AiJson, AiRequest, AiResult, RunCommand } from "./aiJobs.ts";

/** The file a command writes its results to, in the job's folder. */
export const RESULT_FILE = "result.json";
/** The file the request is handed to the command in, in the job's folder. */
const REQUEST_FILE = "request.json";

/**
 * AI jobs run by a command on this machine, such as the browser tests' stand-in: it is given the
 * request's file and the folder, makes the files there, and writes each todo's result to
 * `result.json`, with its files named as they are in the folder.
 */
export class CommandAiJobs implements AiJobs {
  private readonly command: readonly string[];
  private readonly runCommand: RunCommand;

  constructor(command: readonly string[], runCommand: RunCommand) {
    this.command = command;
    this.runCommand = runCommand;
  }

  async run(request: AiRequest, folder: string, say: (line: string) => void): Promise<readonly AiResult[]> {
    const [program = "", ...args] = this.command;
    const requestFile = join(folder, REQUEST_FILE);
    await writeFile(requestFile, JSON.stringify(request));
    try {
      await this.runCommand(program, [...args, requestFile, folder], {}, say);
    } finally {
      await rm(requestFile, { force: true });
    }
    const results = JSON.parse(await readFile(join(folder, RESULT_FILE), "utf8")) as readonly AiResult[];
    await rm(join(folder, RESULT_FILE), { force: true });
    return results.map((result) => ("failed" in result ? result : { files: result.files.map((name) => join(folder, name)), output: result.output as AiJson, seed: result.seed }));
  }
}
