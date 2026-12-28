import type { Plugin } from "vite";
import { localApi } from "../../editor/server/localApi.ts";
import { BALANCE_PLAYER_API } from "../api.ts";

/**
 * A Vite plugin that gives the balance page what plays campaigns as one file. Left to load it as the local server gives code,
 * file by file, each of the page's threads asked for some 800, and on a computer with 32 threads the browser gave up.
 */
export function playerApi(inOneFile: () => Promise<string>): Plugin {
  return localApi("balance-player-api", BALANCE_PLAYER_API, async (_request, reply) => reply.json(200, { program: await inOneFile() }));
}
