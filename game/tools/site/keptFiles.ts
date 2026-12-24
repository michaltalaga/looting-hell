import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, readdirSync, renameSync } from "node:fs";
import { dirname, join, posix } from "node:path";
import type { Plugin } from "vite";

/** What the game's code imports the list of addresses as (`src/infrastructure/site/keptFiles.d.ts`). */
const LIST = "virtual:kept-files";
const RESOLVED_LIST = `\0${LIST}`;
/** Letters of a file's fingerprint in its address. */
const FINGERPRINT_LENGTH = 10;

/** Where a file with this content is served: under a name of its own, so a browser may keep it for good. */
export function keptAddress(path: string, content: Uint8Array, assetsFolder: string): string {
  const { dir, name, ext } = posix.parse(path);
  const print = createHash("sha256").update(content).digest("hex").slice(0, FINGERPRINT_LENGTH);
  return posix.join(assetsFolder, dir, `${name}-${print}${ext}`);
}

/**
 * Serves every file of a folder of the site, such as its models, under an address that changes with its content, beside
 * the built scripts, which are served so already. The browser then keeps it without ever asking whether it is still
 * the same (`public/_headers`). The game's code goes on naming files as they are in the folder, and looks up where each
 * is served. Only a built site does so: the development server serves files as they are, so a new model shows at once.
 */
export function keptFiles(folder: string): Plugin {
  let addresses: ReadonlyMap<string, string> = new Map();
  let site = "";
  return {
    name: "kept-files",
    configResolved({ command, publicDir, root, build }) {
      site = join(root, build.outDir);
      if (command === "build") addresses = new Map(filesIn(publicDir, folder).map((path) => [path, keptAddress(path, readFileSync(join(publicDir, path)), build.assetsDir)]));
    },
    resolveId: (id) => (id === LIST ? RESOLVED_LIST : null),
    load: (id) => (id === RESOLVED_LIST ? `export default ${JSON.stringify(Object.fromEntries(addresses))};` : null),
    closeBundle() {
      for (const [path, address] of addresses) {
        mkdirSync(dirname(join(site, address)), { recursive: true });
        renameSync(join(site, path), join(site, address));
      }
    },
  };
}

/** Every file under this folder, by its path on the site. */
function filesIn(publicDir: string, folder: string): readonly string[] {
  return readdirSync(join(publicDir, folder), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name).slice(join(publicDir, "/").length).replaceAll("\\", "/"));
}
