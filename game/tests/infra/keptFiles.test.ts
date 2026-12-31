import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { type CloudflareApi, CloudflareApiError, createFetchCloudflareApi, type Fetch } from "../../infra/cloudflare/cloudflareApi.ts";
import { type FileStore, keepFiles, type SiteFile } from "../../infra/keptFiles/keepFiles.ts";
import { createR2FileStore } from "../../infra/keptFiles/r2FileStore.ts";
import { fakeCloudflare } from "./fakeCloudflare.ts";

const BUCKET = { accountId: "account", name: "kept" };
const file = (path: string): SiteFile => ({ path, read: () => new TextEncoder().encode(path) });

describe("keeping a version's files", () => {
  test("puts in the store only those it hasn't got, however many there are", async () => {
    const stored = new Set(["assets/old.js", "assets/same.js"]);
    const put: string[] = [];
    const store: FileStore = { paths: async () => stored, put: async (path) => void put.push(path) };
    const added = Array.from({ length: 20 }, (_, n) => `assets/new-${n}.js`);

    const count = await keepFiles(["assets/same.js", ...added].map(file), store);

    assert.deepEqual(put, added);
    assert.equal(count, added.length);
  });

  test("fails when a file can't be put there, so the version doesn't go live", async () => {
    const store: FileStore = { paths: async () => new Set(), put: async () => Promise.reject(new Error("no room")) };

    await assert.rejects(keepFiles([file("assets/new.js")], store));
  });
});

describe("the bucket of kept files", () => {
  const apiOver = (fetch: Fetch): CloudflareApi => createFetchCloudflareApi(fetch, "token");

  test("tells of every file in it, over as many pages as there are", async () => {
    const paths = ["assets/a.js", "assets/b.js", "assets/c.js", "assets/d.js", "assets/e.js"];
    const fetch = fakeCloudflare([], new Map(paths.map((path) => [path, ""])));

    assert.deepEqual([...await createR2FileStore(apiOver(fetch), fetch, "token", BUCKET).paths()], paths);
  });

  test("takes a script as a script, or a browser wouldn't run it", async () => {
    const files = new Map<string, string>();
    const fetch = fakeCloudflare([], files);

    await createR2FileStore(apiOver(fetch), fetch, "token", BUCKET).put("assets/camp-1.js", new Uint8Array());

    assert.match(files.get("assets/camp-1.js") ?? "", /^text\/javascript/);
  });

  test("says why it takes no file", async () => {
    const refused: Fetch = async () => Response.json({ success: false, errors: [{ code: 10000, message: "Authentication error" }], result: null }, { status: 403 });

    await assert.rejects(
      createR2FileStore(apiOver(refused), refused, "token", BUCKET).put("assets/camp-1.js", new Uint8Array()),
      (error) => error instanceof CloudflareApiError && error.reasons[0]?.code === 10000,
    );
  });
});
