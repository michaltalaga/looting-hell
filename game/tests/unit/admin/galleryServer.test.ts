import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { GALLERY_API } from "../../../admin/gallery/api.ts";
import { CATALOGUE_FILE, answerGalleryRequest, galleryApi } from "../../../admin/gallery/server/galleryApi.ts";

const CATALOGUE = JSON.stringify({ kinds: [], pictures: [] });
const PIXELS = new Uint8Array([1, 2, 3]);

async function galleryFolder(): Promise<string> {
  const folder = await mkdtemp(join(tmpdir(), "gallery-"));
  await writeFile(join(folder, CATALOGUE_FILE), CATALOGUE);
  await writeFile(join(folder, "mad-meg.jpg"), PIXELS);
  await writeFile(join(folder, "secret.txt"), "not a picture");
  return folder;
}

describe("the gallery's server", () => {
  it("gives the catalogue, and each picture as what it is", async () => {
    const folder = await galleryFolder();
    expect(await answerGalleryRequest(folder, "GET", "/")).toMatchObject({ status: 200, type: "application/json", body: CATALOGUE });
    const picture = await answerGalleryRequest(folder, "GET", "/mad-meg.jpg?v=1");
    expect(picture).toMatchObject({ status: 200, type: "image/jpeg" });
    expect(new Uint8Array(picture.body as Uint8Array)).toEqual(PIXELS);
  });

  it("serves no file that isn't a picture beside the catalogue", async () => {
    const folder = await galleryFolder();
    for (const path of ["/secret.txt", "/..%2Fsecret.txt", "/../catalogue.json", "/sub/mad-meg.jpg"]) expect((await answerGalleryRequest(folder, "GET", path)).status, path).toBe(404);
  });

  it("says when a picture or the catalogue is missing, and takes no changes", async () => {
    const folder = await galleryFolder();
    expect((await answerGalleryRequest(folder, "GET", "/gone.png")).status).toBe(404);
    expect((await answerGalleryRequest(join(folder, "nowhere"), "GET", "/")).status).toBe(404);
    expect((await answerGalleryRequest(folder, "PUT", "/mad-meg.jpg")).status).toBe(405);
  });

  it("fails on any other error than a missing file", async () => {
    const folder = await galleryFolder();
    await expect(answerGalleryRequest(join(folder, "mad-meg.jpg"), "GET", "/")).rejects.toThrow();
  });
});

describe("the gallery's Vite plugin", () => {
  type Handler = (request: { method?: string; url?: string }, response: FakeResponse) => void;

  interface FakeResponse {
    statusCode: number;
    headers: Record<string, string>;
    body: Promise<unknown>;
    setHeader(name: string, value: string): void;
    end(body: unknown): void;
  }

  function fakeResponse(): FakeResponse {
    let done: (body: unknown) => void = () => undefined;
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

  async function call(folder: string, request: { method?: string; url?: string }): Promise<FakeResponse> {
    let mounted: { prefix: string; handler: Handler } | null = null;
    const server = { middlewares: { use: (prefix: string, handler: Handler) => (mounted = { prefix, handler }) } };
    (galleryApi(folder).configureServer as (server: unknown) => void)(server);
    if (!mounted) throw new Error("The plugin mounted nothing");
    const { prefix, handler } = mounted as { prefix: string; handler: Handler };
    expect(prefix).toBe(GALLERY_API);
    const response = fakeResponse();
    handler(request, response);
    await response.body;
    return response;
  }

  it("serves the folder under the gallery's API, a GET of the catalogue by default", async () => {
    const response = await call(await galleryFolder(), {});
    expect(response.statusCode).toBe(200);
    expect(response.headers["Content-Type"]).toBe("application/json");
    expect(await response.body).toBe(CATALOGUE);
  });

  it("answers an error it didn't expect with a 500", async () => {
    const folder = await galleryFolder();
    const response = await call(join(folder, "mad-meg.jpg"), { method: "GET", url: "/" });
    expect(response.statusCode).toBe(500);
  });
});
