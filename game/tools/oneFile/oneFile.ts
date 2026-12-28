import { build } from "vite";
import type { Rolldown } from "vite";

/** Where a program runs: started by Node, whose own modules it may use, or in a browser. */
export type RunsIn = "node" | "browser";

/** A program of the project and all it imports as one file, which needs nothing beside it, made of the files as they are now. */
export async function oneFile(program: string, runsIn: RunsIn): Promise<string> {
  const built = await build({
    configFile: false,
    logLevel: "error",
    publicDir: false,
    ssr: { noExternal: true, target: runsIn === "node" ? "node" : "webworker" },
    build: { ssr: program, write: false, minify: false },
  });
  const [file] = (built as Rolldown.RolldownOutput).output;
  return file.code;
}
