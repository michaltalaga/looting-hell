import type { IncomingMessage, ServerResponse } from "node:http";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import { AFTER_SAVE_API, JOBS_API } from "../../../admin/editor/api.ts";
import { HttpAfterSave } from "../../../admin/editor/infrastructure/httpAfterSave.ts";
import { HttpJobs } from "../../../admin/editor/infrastructure/httpJobs.ts";
import { afterSaveApi } from "../../../admin/editor/server/afterSaveApi.ts";
import type { FollowUp } from "../../../admin/editor/server/afterSaveApi.ts";
import { JobBoard, jobsApi } from "../../../admin/editor/server/jobBoard.ts";

let stop: () => void = () => undefined;

afterEach(() => stop());

type Handler = (request: IncomingMessage, response: ServerResponse) => void;

/** The plugins behind a real HTTP server, mounted as Vite mounts them, and the page's client for them. */
async function served(followUp: FollowUp) {
  const board = new JobBoard();
  const handlers = new Map<string, Handler>();
  for (const plugin of [afterSaveApi(followUp, board), jobsApi(board)]) {
    (plugin.configureServer as (server: unknown) => void)({ middlewares: { use: (prefix: string, handler: Handler) => handlers.set(prefix, handler) } });
  }
  const server = createServer((request, response) => {
    const [prefix = "", handler] = [...handlers].find(([mounted]) => request.url?.startsWith(mounted)) ?? [];
    request.url = request.url?.slice(prefix.length) || "/";
    if (handler) handler(request, response);
    else response.writeHead(404).end();
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  stop = () => server.close();
  const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const client = (path = AFTER_SAVE_API) => new HttpAfterSave(`${origin}${path}`, fetch, new HttpJobs(`${origin}${JOBS_API}`, fetch), () => new Promise((resolve) => setTimeout(resolve, 1)));
  return { origin, client };
}

describe("what follows a save, done by the local server", () => {
  it("is followed to its end, each step told", async () => {
    const { client } = await served(async (say) => say("Making the statue"));
    const told: string[] = [];
    expect(await client().run((line) => told.push(line))).toBeNull();
    expect(told).toEqual(["Making the statue"]);
  });

  it("says what couldn't be done, or that the server refused", async () => {
    const { client } = await served(() => Promise.reject(new Error("the stone cracked")));
    expect(await client().run(() => undefined)).toContain("the stone cracked");
    expect(await client("/nowhere").run(() => undefined)).toContain("404");
  });

  it("is done once for each save, one after another, as each may have changed the content since the one before began", async () => {
    const steps: string[] = [];
    let saves = 0;
    const { client } = await served(async () => {
      const save = (saves += 1);
      steps.push(`start ${save}`);
      await new Promise((resolve) => setTimeout(resolve, 10));
      steps.push(`end ${save}`);
      if (save === 1) throw new Error("the stone cracked");
    });
    const ended = await Promise.all([client().run(() => undefined), client().run(() => undefined)]);
    expect(steps).toEqual(["start 1", "end 1", "start 2", "end 2"]);
    expect(ended.filter((failed) => failed === null)).toHaveLength(1);
  });

  it("begins only when asked to", async () => {
    let runs = 0;
    const { origin } = await served(async () => void (runs += 1));
    expect((await fetch(`${origin}${AFTER_SAVE_API}`)).status).toBe(405);
    expect(runs).toBe(0);
  });
});
