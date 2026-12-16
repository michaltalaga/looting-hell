import { mkdtemp, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { HttpContentStore } from "../../../admin/editor/infrastructure/httpContentStore.ts";
import { answerContentRequest } from "../../../admin/editor/server/contentApi.ts";
import { readRecords, writeRecord } from "../../../admin/editor/server/contentFiles.ts";
import type { CollectionFiles } from "../../../admin/editor/server/contentFiles.ts";

let folder: CollectionFiles;
let file: CollectionFiles;

beforeEach(async () => {
  const root = await mkdtemp(join(tmpdir(), "content-"));
  folder = { id: "bands", layout: "folder", path: join(root, "bands") };
  file = { id: "instruments", layout: "file", path: join(root, "instruments.json") };
  await mkdir(folder.path);
  await writeFile(join(folder.path, "quiet.json"), JSON.stringify({ id: "quiet", name: "The Quiet" }));
  await writeFile(join(folder.path, "loud.json"), JSON.stringify({ id: "loud", name: "The Loud" }));
  await writeFile(join(folder.path, "notes.txt"), "not content");
  await writeFile(file.path, JSON.stringify([{ id: "drum", name: "Drum" }]));
});

const json = async (path: string) => JSON.parse(await readFile(path, "utf8")) as unknown;

describe("content files", () => {
  it("read a folder's records, one per JSON file, by file name", async () => {
    expect((await readRecords(folder)).map((record) => record["id"])).toEqual(["loud", "quiet"]);
  });

  it("refuse a file whose record has another id than its name", async () => {
    await writeFile(join(folder.path, "odd.json"), JSON.stringify({ id: "even" }));
    await expect(readRecords(folder)).rejects.toThrow();
  });

  it("write a folder's record to its own file, as the formatter keeps JSON, and nothing else", async () => {
    await writeRecord(folder, { id: "new", name: "New", tags: ["a"] });
    expect(await readFile(join(folder.path, "new.json"), "utf8")).toBe('{\n  "id": "new",\n  "name": "New",\n  "tags": [\n    "a"\n  ]\n}\n');
    expect((await readdir(folder.path)).sort()).toEqual(["loud.json", "new.json", "notes.txt", "quiet.json"]);
  });

  it("replace a record in a list file, or add it at the end", async () => {
    await writeRecord(file, { id: "drum", name: "Big drum" });
    await writeRecord(file, { id: "lute", name: "Lute" });
    expect(await json(file.path)).toEqual([
      { id: "drum", name: "Big drum" },
      { id: "lute", name: "Lute" },
    ]);
  });

  it("refuse an id that could name a file elsewhere", async () => {
    await expect(writeRecord(folder, { id: "../escape" })).rejects.toThrow();
    await expect(writeRecord(folder, { name: "no id" })).rejects.toThrow();
  });

  it("refuse a list file that isn't a list of records with ids", async () => {
    await writeFile(file.path, JSON.stringify({ id: "drum" }));
    await expect(readRecords(file)).rejects.toThrow();
  });
});

describe("content API", () => {
  const answer = (method: string, path: string, body = "") => answerContentRequest([folder, file], method, path, body);

  it("lists a collection's records", async () => {
    const response = await answer("GET", "/instruments?fresh=1");
    expect(response).toEqual({ status: 200, body: [{ id: "drum", name: "Drum" }] });
  });

  it("writes a record", async () => {
    const response = await answer("PUT", "/bands/loud", JSON.stringify({ id: "loud", name: "Louder" }));
    expect(response.status).toBe(200);
    expect(await json(join(folder.path, "loud.json"))).toEqual({ id: "loud", name: "Louder" });
  });

  it("refuses what it can't do, and writes nothing then", async () => {
    expect((await answer("GET", "/nothing")).status).toBe(404);
    expect((await answer("GET", "/bands/loud/more")).status).toBe(404);
    expect((await answer("DELETE", "/bands/loud")).status).toBe(405);
    expect((await answer("PUT", "/bands/loud", "{not json")).status).toBe(400);
    expect((await answer("PUT", "/bands/loud", JSON.stringify({ id: "quiet" }))).status).toBe(400);
    expect((await answer("PUT", "/bands/loud", JSON.stringify(["loud"]))).status).toBe(400);
    expect(await json(join(folder.path, "loud.json"))).toEqual({ id: "loud", name: "The Loud" });
  });

  it("reports a file it can't read as a server error", async () => {
    await writeFile(file.path, "{broken");
    expect((await answer("GET", "/instruments")).status).toBe(500);
  });
});

describe("the page's store", () => {
  /** A fetch that answers as the content API does, from the files above. */
  const apiFetch = async (url: string, init?: RequestInit) => {
    const answer = await answerContentRequest([folder, file], init?.method ?? "GET", url.replace("/api/content", ""), typeof init?.body === "string" ? init.body : "");
    return new Response(JSON.stringify(answer.body), { status: answer.status });
  };
  const store = () => new HttpContentStore("/api/content", apiFetch);

  it("loads and saves through the API", async () => {
    await store().save("instruments", { id: "lute", name: "Lute" });
    expect((await store().load("instruments")).map((record) => record["id"])).toEqual(["drum", "lute"]);
  });

  it("fails with the server's reason", async () => {
    await expect(store().load("nothing")).rejects.toThrow(/No content/);
    const bare = new HttpContentStore("/api/content", () => Promise.resolve(new Response("null", { status: 503 })));
    await expect(bare.save("bands", { id: "x" })).rejects.toThrow(/503/);
  });
});
