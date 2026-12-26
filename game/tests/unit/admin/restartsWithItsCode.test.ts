import { mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createServer } from "vite";

const SERVER_CODE = resolve(dirname(fileURLToPath(import.meta.url)), "../../../admin/editor/server");
const QUIET_MS = 50;

/** A server's settings as the game's local server has them: pages are never updated by themselves, and what it answers with is code of its own. It works on what `/work` asks until `/rest`. */
const CONFIG = `
import { JobBoard } from ${JSON.stringify(join(SERVER_CODE, "jobBoard.ts"))};
import { restartsWithItsCode } from ${JSON.stringify(join(SERVER_CODE, "restartsWithItsCode.ts"))};
import { ANSWER } from "./answer.ts";
const board = new JobBoard();
let rest = () => undefined;
const answers = {
  "/answer": () => ANSWER,
  "/work": () => board.start({ collection: "statues", recordId: "one", task: "carve" }, () => new Promise((resolve) => (rest = resolve))).id,
  "/rest": () => String(rest()),
};
export default {
  server: { host: "127.0.0.1", port: 0, hmr: false },
  plugins: [restartsWithItsCode(board, ${QUIET_MS}), {
    name: "answers",
    configureServer: (server) => void server.middlewares.use((request, response, next) => (request.url in answers ? response.end(answers[request.url]()) : next())),
  }],
};
`;

describe("the game's local server, once its own code has changed", () => {
  let folder: string;
  let server: Awaited<ReturnType<typeof createServer>>;
  const write = (file: string, text: string) => writeFileSync(join(folder, file), text);
  const pull = (answer: string) => write("answer.ts", `export const ANSWER = "${answer}";`);
  /** What the server answers now, or nothing while it is starting again. */
  const ask = async (path: string) => {
    const address = server.resolvedUrls?.local[0];
    return address ? fetch(new URL(path, address)).then((response) => response.text(), () => null) : null;
  };

  beforeEach(async () => {
    folder = realpathSync(mkdtempSync(join(tmpdir(), "own-code-")));
    pull("old");
    write("vite.config.ts", CONFIG);
    write("page.ts", "export {};");
    server = await createServer({ root: folder, configFile: join(folder, "vite.config.ts"), logLevel: "silent" });
    await Promise.all([new Promise((resolve) => server.watcher.once("ready", resolve)), server.listen()]);
  });
  afterEach(async () => {
    await server.close();
    rmSync(folder, { recursive: true });
  });

  it("starts again by itself, so that nothing is made by the code it was started with", async () => {
    expect(await ask("/answer")).toBe("old");
    pull("new");
    await expect.poll(() => ask("/answer")).toBe("new");
    pull("newer");
    await expect.poll(() => ask("/answer")).toBe("newer");
  });

  it("ends the job it is at first", async () => {
    await ask("/work");
    pull("new");
    await new Promise((resolve) => setTimeout(resolve, 20 * QUIET_MS));
    expect(await ask("/answer")).toBe("old");
    await ask("/rest");
    await expect.poll(() => ask("/answer")).toBe("new");
  });

  it("goes on when a file changes that is no code of its own", async () => {
    const before = server.httpServer;
    write("page.ts", "export const changed = true;");
    await new Promise((resolve) => setTimeout(resolve, 20 * QUIET_MS));
    expect(server.httpServer).toBe(before);
  });
});
