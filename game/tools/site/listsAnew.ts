import { join } from "node:path";
import type { Plugin } from "vite";

/**
 * Has a page opened again list the files of the site's code as they are by then (`import.meta.glob`), such as its
 * pictures: Vite does so by itself only where it updates open pages.
 */
export function listsAnew(folder: string): Plugin {
  return {
    name: "lists-anew",
    configureServer({ watcher, config, environments }) {
      const watched = join(config.root, folder);
      const forget = (file: string) => {
        if (join(file).startsWith(watched)) environments["client"]?.moduleGraph.invalidateAll();
      };
      watcher.on("add", forget).on("unlink", forget);
    },
  };
}
