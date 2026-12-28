import { join } from "node:path";
import type { Plugin } from "vite";

/** What the game's code imports the thread's address as (`src/infrastructure/site/recordingThread.d.ts`). */
const ADDRESS = "virtual:recording-thread";
const RESOLVED_ADDRESS = `\0${ADDRESS}`;

/**
 * Builds a thread that a page starts together with the pages. By itself Vite builds one on its own, with a copy of all it
 * uses: a second 3D engine, larger than the rest of the game's code, to be downloaded and read beside the one the page has.
 */
export function threadBeside(program: string): Plugin {
  let isBuilt = false;
  let file = "";
  return {
    name: "thread-beside",
    configResolved({ command }) {
      isBuilt = command === "build";
    },
    buildStart() {
      if (isBuilt) file = this.emitFile({ type: "chunk", id: join(this.environment.config.root, program) });
    },
    resolveId: (id) => (id === ADDRESS ? RESOLVED_ADDRESS : null),
    load: (id) => (id === RESOLVED_ADDRESS ? `export default ${isBuilt ? `import.meta.ROLLUP_FILE_URL_${file}` : JSON.stringify(`/${program}`)};` : null),
  };
}
