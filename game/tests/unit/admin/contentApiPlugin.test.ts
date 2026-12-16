import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import { describe, expect, it } from "vitest";
import { contentApi } from "../../../admin/editor/server/contentApi.ts";

type Handler = (request: Readable & { method: string; url: string }, response: FakeResponse) => void;

interface FakeResponse {
  statusCode: number;
  headers: Record<string, string>;
  body: Promise<string>;
  setHeader(name: string, value: string): void;
  end(body: string): void;
}

function fakeResponse(): FakeResponse {
  let done: (body: string) => void = () => undefined;
  return {
    statusCode: 0,
    headers: {},
    body: new Promise((resolve) => (done = resolve)),
    setHeader(name, value) {
      this.headers[name] = value;
    },
    end: (body) => done(body),
  };
}

/** The plugin's handler, as Vite's server would mount it. */
async function mountedHandler(): Promise<{ prefix: string; handler: Handler }> {
  const path = join(await mkdtemp(join(tmpdir(), "api-")), "things.json");
  await writeFile(path, JSON.stringify([{ id: "a" }]));
  let mounted: { prefix: string; handler: Handler } | null = null;
  const server = { middlewares: { use: (prefix: string, handler: Handler) => (mounted = { prefix, handler }) } };
  const plugin = contentApi([{ id: "things", layout: "file", path }]);
  (plugin.configureServer as (server: unknown) => void)(server);
  if (!mounted) throw new Error("The plugin mounted nothing");
  return mounted;
}

async function call(method: string, url: string, body = ""): Promise<FakeResponse> {
  const { handler } = await mountedHandler();
  const request = Object.assign(Readable.from(body ? [Buffer.from(body)] : []), { method, url });
  const response = fakeResponse();
  handler(request, response);
  await response.body;
  return response;
}

describe("the content API plugin", () => {
  it("mounts under the API's path and answers with JSON", async () => {
    expect((await mountedHandler()).prefix).toBe("/api/content");
    const response = await call("GET", "/things");
    expect(response.statusCode).toBe(200);
    expect(response.headers["Content-Type"]).toBe("application/json");
    expect(JSON.parse(await response.body)).toEqual([{ id: "a" }]);
  });

  it("takes a record in the request's body", async () => {
    expect((await call("PUT", "/things/b", JSON.stringify({ id: "b" }))).statusCode).toBe(200);
  });

  it("refuses a body too big to be a record", async () => {
    expect((await call("PUT", "/things/b", "x".repeat(1_000_001))).statusCode).toBe(413);
  });
});
