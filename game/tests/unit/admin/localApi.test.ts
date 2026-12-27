import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { request as httpRequest } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { JobBoard } from "../../../admin/editor/server/jobBoard.ts";
import { noteInJson, readJsonObject } from "../../../admin/editor/server/jsonFile.ts";
import { localApi, withBody } from "../../../admin/editor/server/localApi.ts";
import { MADE_FROM_FILE, madeFilesApi } from "../../../admin/editor/server/madeFilesApi.ts";
import type { Maker } from "../../../admin/editor/server/madeFilesApi.ts";
import { sourcesApi } from "../../../admin/editor/server/sourcesApi.ts";
import { localServer } from "./localServer.ts";

let folder = "";
let stop: () => void = () => undefined;

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), "local-api-"));
});

afterEach(async () => {
  stop();
  await rm(folder, { recursive: true, force: true });
});

/** The editor's server with these plugins, and one more that shows that it still answers. */
async function served(...plugins: Parameters<typeof localServer>[0]) {
  const server = await localServer([...plugins, localApi("alive", "/alive", (_request, reply) => reply.json(200, "yes"))]);
  stop = server.stop;
  return { origin: server.origin, isAlive: async () => (await fetch(`${server.origin}/alive`)).ok };
}

describe("the editor's local server", () => {
  it("tells the page what went wrong in an answer, and goes on", async () => {
    const { origin, isAlive } = await served(
      localApi("now", "/now", () => {
        throw new Error("no chisel");
      }),
      localApi("later", "/later", withBody(() => Promise.reject(new Error("no stone")))),
    );
    for (const [path, reason] of [["/now", "no chisel"], ["/later", "no stone"]] as const) {
      const response = await fetch(`${origin}${path}`, { method: "POST", body: "x" });
      expect(response.status).toBe(500);
      expect(await response.json()).toEqual({ error: reason });
    }
    expect(await isAlive()).toBe(true);
  });

  it("goes on when a file it was to send is missing", async () => {
    const maker: Maker = { collection: "statues", folder, extension: ".txt", make: () => Promise.resolve() };
    await writeFile(join(folder, MADE_FROM_FILE), JSON.stringify({ david: 1 }));
    const { origin, isAlive } = await served(madeFilesApi([maker], new JobBoard()));
    expect((await fetch(`${origin}/api/made/statues/david`)).status).toBe(500);
    expect(await isAlive()).toBe(true);
  });

  it("goes on when an upload is cut off, and keeps none of it", async () => {
    const { origin, isAlive } = await served(sourcesApi(folder, [".glb"]));
    const upload = httpRequest(`${origin}/api/sources/parts/glaive?name=a.glb`, { method: "POST", headers: { "Content-Length": "1000" } });
    const cut = new Promise((resolve) => upload.once("error", resolve));
    upload.write("some of it", () => upload.destroy(new Error("cut off")));
    await cut;
    expect(await isAlive()).toBe(true);
    await expect.poll(() => filesIn(folder)).toEqual([]);
  });
});

async function filesIn(root: string): Promise<string[]> {
  return (await readdir(root, { recursive: true, withFileTypes: true })).filter((entry) => entry.isFile()).map(({ name }) => name);
}

describe("a JSON file that things are noted in", () => {
  const conflict = `{\n<<<<<<< HEAD\n  "a": 1\n=======\n  "a": 2\n>>>>>>> other\n}\n`;

  it("holds every note, sorted, those made at once too", async () => {
    const path = join(folder, "notes", "made.json");
    await Promise.all(["b", "c", "a"].map((key, index) => noteInJson(path, key, index)));
    expect(await readFile(path, "utf8")).toBe(`{\n  "a": 2,\n  "b": 0,\n  "c": 1\n}\n`);
  });

  it("is empty where there is none", async () => {
    expect(await readJsonObject(join(folder, "none.json"))).toEqual({});
  });

  it("is never written over while it can't be read, and takes notes again once it can", async () => {
    const path = join(folder, "made.json");
    for (const broken of [conflict, "[1, 2]"]) {
      await writeFile(path, broken);
      await expect(noteInJson(path, "b", 1)).rejects.toThrow();
      expect(await readFile(path, "utf8")).toBe(broken);
    }
    await writeFile(path, `{ "a": 1 }`);
    await noteInJson(path, "b", 1);
    expect(await readJsonObject(path)).toEqual({ a: 1, b: 1 });
  });
});
