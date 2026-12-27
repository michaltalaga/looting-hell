import { normalizePath } from "vite";
import type { Plugin } from "vite";
import type { JobBoard } from "./jobBoard.ts";

/** A pull writes its files one after another: the server starts again only once none has changed for this long, in milliseconds, and an open page has heard how its last job ended. */
const QUIET_MS = 1500;

/**
 * Starts the local server again when its own code changes, as a pull does, once its jobs have ended. Otherwise it would
 * go on writing files by the code it was started with, over what newer code has made. Vite does so by itself only where
 * it updates open pages (`hmr`), which stay as they are here.
 */
export function restartsWithItsCode(board: JobBoard, quietMs = QUIET_MS): Plugin {
  return {
    name: "restarts-with-its-code",
    configureServer(server) {
      const { watcher, httpServer, config } = server;
      const own = new Set([config.configFile, ...config.configFileDependencies]);
      let waiting: NodeJS.Timeout | undefined;
      const restartOnceQuiet = () => {
        clearTimeout(waiting);
        waiting = setTimeout(() => {
          if (board.isBusy()) return restartOnceQuiet();
          config.logger.info("The server's own code has changed, so it starts again…", { timestamp: true });
          void server.restart();
        }, quietMs);
      };
      watcher.on("all", (_event, file) => own.has(normalizePath(file)) && restartOnceQuiet());
      httpServer?.once("close", () => clearTimeout(waiting));
    },
  };
}
