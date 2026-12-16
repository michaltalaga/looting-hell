import { mkdtemp, readFile, readdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { HttpSourceFiles } from "../../../admin/editor/infrastructure/httpSourceFiles.ts";
import type { Json } from "../../../admin/editor/json.ts";
import type { Reply } from "../../../admin/editor/server/reply.ts";
import { FileRefused, answerSources, keepFile, sourceFile, sourcesApi } from "../../../admin/editor/server/sourcesApi.ts";
import { fileName } from "../../../admin/editor/sourceFiles.ts";

const ACCEPT = [".glb", ".png"];
const folder = () => mkdtemp(join(tmpdir(), "sources-"));

async function* bytes(...chunks: string[]): AsyncGenerator<string> {
  for (const chunk of chunks) yield chunk;
}

async function answered(root: string, method: string, url: string, body = bytes()) {
  const seen: { status?: number; body?: Json; file?: string; type?: string } = {};
  const reply: Reply = { json: (status, json) => Object.assign(seen, { status, body: json }), file: (path, type) => Object.assign(seen, { file: path, type }) };
  await answerSources(root, ACCEPT, method, url, body, reply);
  return seen;
}

describe("source files on the local server", () => {
  it("keeps a file for its record, named after it and its contents, so a changed file never takes an old one's name", async () => {
    const root = await folder();
    const first = await keepFile(root, "parts", "glaive", "My Glaive (final).GLB", bytes("gl", "TF"), ACCEPT);
    expect(first).toMatch(/^parts\/glaive\/my-glaive-final-[0-9a-f]{8}\.glb$/);
    expect(await readFile(join(root, first), "utf8")).toBe("glTF");
    expect(await keepFile(root, "parts", "glaive", "My Glaive (final).glb", bytes("glTF"), ACCEPT)).toBe(first);
    expect(await keepFile(root, "parts", "glaive", "My Glaive (final).glb", bytes("glTF2"), ACCEPT)).not.toBe(first);
    expect(await readdir(join(root, "parts", "glaive"))).toHaveLength(2);
  });

  it("refuses a kind of file it doesn't take, and a record that can't be a folder, leaving nothing behind", async () => {
    const root = await folder();
    await expect(keepFile(root, "parts", "glaive", "virus.exe", bytes("x"), ACCEPT)).rejects.toBeInstanceOf(FileRefused);
    await expect(keepFile(root, "parts", "..", "a.glb", bytes("x"), ACCEPT)).rejects.toBeInstanceOf(FileRefused);
    expect(await readdir(root)).toEqual([]);
  });

  it("finds a kept file only by a path that stays in the folder", () => {
    expect(sourceFile("/root", "parts/glaive/a-1.glb")).toBe(join("/root", "parts", "glaive", "a-1.glb"));
    for (const path of ["parts/glaive", "parts/../x/a.glb", "parts/glaive/../a.glb", "parts/glaive/.hidden", "a/b/c/d"]) expect(sourceFile("/root", path)).toBeNull();
  });

  it("answers the page: keeps a file sent, sends it back as what it is, and says why not", async () => {
    const root = await folder();
    const kept = await answered(root, "POST", "/parts/glaive?name=look.png", bytes("png"));
    expect(kept.status).toBe(201);
    const path = (kept.body as { file: string }).file;
    expect(await answered(root, "GET", `/${path}`)).toMatchObject({ file: join(root, path), type: "image/png" });
    expect((await answered(root, "GET", "/parts/glaive/none.png")).status).toBe(404);
    expect((await answered(root, "GET", "/parts/glaive")).status).toBe(404);
    expect((await answered(root, "POST", "/parts/glaive", bytes("x"))).status).toBe(400);
    expect((await answered(root, "POST", "/parts/glaive/more?name=a.png", bytes("x"))).status).toBe(400);
    expect((await answered(root, "POST", "/parts/glaive?name=a.txt", bytes("x"))).status).toBe(400);
    expect((await answered(root, "DELETE", "/parts/glaive")).status).toBe(405);
  });

  it("is served by a plugin under its own path", () => {
    let mounted = "";
    (sourcesApi("/root", ACCEPT).configureServer as (server: unknown) => void)({ middlewares: { use: (prefix: string) => (mounted = prefix) } });
    expect(mounted).toBe("/api/sources");
  });
});

describe("source files from the page", () => {
  it("sends a file with its name and gives the path the server kept it at, or the server's reason", async () => {
    const asked: string[] = [];
    const files = new HttpSourceFiles("/api/sources", (url) => {
      asked.push(url);
      return Promise.resolve(url.includes("bad") ? Response.json({ error: "no thanks" }, { status: 400 }) : Response.json({ file: "parts/glaive/x-1.glb" }, { status: 201 }));
    });
    expect(await files.add("parts", "glaive", new Blob(["x"]), "My glaive.glb")).toBe("parts/glaive/x-1.glb");
    expect(asked).toEqual(["/api/sources/parts/glaive?name=My%20glaive.glb"]);
    await expect(files.add("parts", "bad", new Blob(["x"]), "a.glb")).rejects.toThrow("no thanks");
    const silent = new HttpSourceFiles("/s", () => Promise.resolve(Response.json(null, { status: 500 })));
    await expect(silent.add("parts", "a", new Blob(["x"]), "a.glb")).rejects.toThrow("500");
    expect(files.url("parts/glaive/x 1.glb")).toBe("/api/sources/parts/glaive/x%201.glb");
    expect(fileName("parts/glaive/x-1.glb")).toBe("x-1.glb");
  });
});
