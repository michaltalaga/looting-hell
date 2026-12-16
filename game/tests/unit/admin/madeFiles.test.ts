import { mkdtemp, readFile, readdir, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import type { IncomingMessage, Server, ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { MADE_API } from "../../../admin/editor/api.ts";
import { HttpMadeFiles } from "../../../admin/editor/infrastructure/httpMadeFiles.ts";
import type { Json } from "../../../admin/editor/json.ts";
import { madeState } from "../../../admin/editor/madeFiles.ts";
import { MADE_FROM_FILE, MadeFilesApi, madeFilesApi } from "../../../admin/editor/server/madeFilesApi.ts";
import type { Maker, Reply } from "../../../admin/editor/server/madeFilesApi.ts";

/** A maker that writes what it was asked for into the file, or fails when asked to. */
function fakeMaker(folder: string, calls: string[] = []): Maker {
  return {
    collection: "statues",
    folder,
    extension: ".txt",
    async make(from, out, say) {
      calls.push(`start ${JSON.stringify(from)}`);
      say("carving");
      await new Promise((resolve) => setTimeout(resolve, 5));
      if (from === "crack") throw new Error("the stone cracked");
      await writeFile(out, JSON.stringify(from));
      calls.push(`end ${JSON.stringify(from)}`);
    },
  };
}

interface Recorded {
  status?: number;
  body?: Json;
  file?: string;
  lines: Json[];
  ended: boolean;
}

function recordingReply(): { reply: Reply; seen: Recorded } {
  const seen: Recorded = { lines: [], ended: false };
  return {
    seen,
    reply: {
      json: (status, body) => Object.assign(seen, { status, body }),
      file: (path) => (seen.file = path),
      lines: () => ({ send: (line) => seen.lines.push(line), end: () => (seen.ended = true) }),
    },
  };
}

async function asked(api: MadeFilesApi, method: string, path: string, body = ""): Promise<Recorded> {
  const { reply, seen } = recordingReply();
  await api.answer(method, path, body, reply);
  return seen;
}

const folder = () => mkdtemp(join(tmpdir(), "made-"));

describe("made files on the local server", () => {
  it("makes a file from what the page sent, says what the tool says, and remembers what it was made from", async () => {
    const dir = await folder();
    const api = new MadeFilesApi([fakeMaker(dir)]);
    expect((await asked(api, "GET", "/statues")).body).toEqual({});
    const made = await asked(api, "POST", "/statues/david", JSON.stringify({ from: { pose: "standing" } }));
    expect(made.lines).toEqual([{ say: "carving" }, { made: true }]);
    expect(made.ended).toBe(true);
    expect(JSON.parse(await readFile(join(dir, "david.txt"), "utf8"))).toEqual({ pose: "standing" });
    expect((await asked(api, "GET", "/statues")).body).toEqual({ david: { pose: "standing" } });
    expect((await asked(api, "GET", "/statues/david")).file).toBe(join(dir, "david.txt"));
  });

  it("keeps the old file when the tool fails, and leaves nothing half made", async () => {
    const dir = await folder();
    const api = new MadeFilesApi([fakeMaker(dir)]);
    await asked(api, "POST", "/statues/david", JSON.stringify({ from: "marble" }));
    const failed = await asked(api, "POST", "/statues/david", JSON.stringify({ from: "crack" }));
    expect(failed.lines.at(-1)).toHaveProperty("failed");
    expect(JSON.parse(await readFile(join(dir, "david.txt"), "utf8"))).toBe("marble");
    expect((await asked(api, "GET", "/statues")).body).toEqual({ david: "marble" });
    expect((await readdir(dir)).sort()).toEqual(["david.txt", MADE_FROM_FILE]);
  });

  it("makes one file at a time, telling a waiting one why it waits", async () => {
    const calls: string[] = [];
    const api = new MadeFilesApi([fakeMaker(await folder(), calls)]);
    const [first, second] = await Promise.all([asked(api, "POST", "/statues/a", JSON.stringify({ from: 1 })), asked(api, "POST", "/statues/b", JSON.stringify({ from: 2 }))]);
    expect(calls).toEqual(["start 1", "end 1", "start 2", "end 2"]);
    expect(first.lines).toEqual([{ say: "carving" }, { made: true }]);
    expect(second.lines).toHaveLength(3);
    expect(second.lines.at(-1)).toEqual({ made: true });
  });

  it("refuses what it can't do", async () => {
    const api = new MadeFilesApi([fakeMaker(await folder())]);
    expect((await asked(api, "GET", "/paintings")).status).toBe(404);
    expect((await asked(api, "GET", "/statues/a/b")).status).toBe(404);
    expect((await asked(api, "POST", "/statues/..", JSON.stringify({ from: 1 }))).status).toBe(404);
    expect((await asked(api, "GET", "/statues/never")).status).toBe(404);
    expect((await asked(api, "POST", "/statues/a", "not json")).status).toBe(400);
    expect((await asked(api, "POST", "/statues/a", JSON.stringify({ to: 1 }))).status).toBe(400);
    expect((await asked(api, "DELETE", "/statues/a")).status).toBe(405);
  });

  it("reads a broken record of what files were made from as none", async () => {
    const dir = await folder();
    await writeFile(join(dir, MADE_FROM_FILE), "[1, 2]");
    expect((await asked(new MadeFilesApi([fakeMaker(dir)]), "GET", "/statues")).body).toEqual({});
  });
});

describe("made files over HTTP", () => {
  let server: Server | null = null;

  afterEach(() => {
    server?.close();
    server = null;
  });

  /** The plugin's handler behind a real HTTP server, and the page's client for it. */
  async function served(dir: string): Promise<HttpMadeFiles> {
    let handler: ((request: IncomingMessage, response: ServerResponse) => void) | null = null;
    const plugin = madeFilesApi([fakeMaker(dir)]);
    (plugin.configureServer as (server: unknown) => void)({ middlewares: { use: (_prefix: string, mounted: typeof handler) => (handler = mounted) } });
    server = createServer((request, response) => handler?.(request, response));
    await new Promise<void>((resolve) => server?.listen(0, "127.0.0.1", resolve));
    const { port } = server.address() as AddressInfo;
    // Vite mounts the handler under the API's path and strips it; the client calls the server's root here.
    return new HttpMadeFiles(`http://127.0.0.1:${port}`, (url, init) => fetch(url, init));
  }

  it("streams the tool's lines to the page, then serves the file", async () => {
    const dir = await folder();
    const made = await served(dir);
    const lines: string[] = [];
    expect(await made.make("statues", "david", { pose: "standing" }, (line) => lines.push(line))).toEqual({ made: true });
    expect(lines).toEqual(["carving"]);
    expect(await made.madeFrom("statues")).toEqual(new Map([["david", { pose: "standing" }]]));
    const file = await fetch(made.fileUrl("statues", "david"));
    expect(JSON.parse(await file.text())).toEqual({ pose: "standing" });
  });

  it("tells the page how a make failed, and when the server refused", async () => {
    const made = await served(await folder());
    expect(await made.make("statues", "david", "crack", () => undefined)).toHaveProperty("failed");
    expect(await made.make("paintings", "x", 1, () => undefined)).toHaveProperty("failed");
    await expect(made.madeFrom("paintings")).rejects.toThrow();
  });

  it("refuses a body too big to be a request", async () => {
    await served(await folder());
    const { port } = server!.address() as AddressInfo;
    const response = await fetch(`http://127.0.0.1:${port}/statues/a`, { method: "POST", body: "x".repeat(2_000_000) });
    expect(response.status).toBe(413);
  });
});

describe("reading a stream of lines", () => {
  it("joins lines cut across chunks and takes a last line with no newline", async () => {
    const chunks = ['{"say":"a"}\n{"sa', 'y":"b"}\n\n', '{"made":true}'];
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        for (const chunk of chunks) controller.enqueue(new TextEncoder().encode(chunk));
        controller.close();
      },
    });
    const made = new HttpMadeFiles(MADE_API, () => Promise.resolve(new Response(body)));
    const lines: string[] = [];
    expect(await made.make("statues", "a", 1, (line) => lines.push(line))).toEqual({ made: true });
    expect(lines).toEqual(["a", "b"]);
  });

  it("says the server stopped when the stream ends without an outcome", async () => {
    const made = new HttpMadeFiles(MADE_API, () => Promise.resolve(new Response('{"say":"a"}\n7\n')));
    expect(await made.make("statues", "a", 1, () => undefined)).toHaveProperty("failed");
  });
});

describe("a made file's state", () => {
  it("is none before it is made, current while the record gives the same, outdated after", () => {
    expect(madeState({ a: 1 }, undefined)).toBe("none");
    expect(madeState({ a: 1 }, { a: 1 })).toBe("current");
    expect(madeState({ a: 2 }, { a: 1 })).toBe("outdated");
  });
});
