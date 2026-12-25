import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { type CloudflareApi, CloudflareApiError, createFetchCloudflareApi, type Fetch } from "../../infra/cloudflare/cloudflareApi.ts";
import { type FileStore, keepFiles, type SiteFile } from "../../infra/keptFiles/keepFiles.ts";
import { createR2FileStore, ensureBucket } from "../../infra/keptFiles/r2FileStore.ts";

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

/** Cloudflare's API over a bucket held in memory, listing two files at a time. */
function fakeCloudflare(buckets: string[], files: Map<string, string>): Fetch {
  const envelope = (result: unknown) => Response.json({ success: true, errors: [], result });
  return async (url, init) => {
    const { pathname, searchParams } = new URL(url);
    const [, path] = pathname.split("/objects/");
    if (pathname.endsWith("/r2/buckets")) {
      if (init.method === "POST") buckets.push((JSON.parse(init.body as string) as { name: string }).name);
      return envelope({ buckets: buckets.map((name) => ({ name })) });
    }
    if (path === undefined) return envelope([...files.keys()].sort().filter((key) => key > (searchParams.get("start_after") ?? "")).slice(0, 2).map((key) => ({ key })));
    files.set(path, (init.headers as Record<string, string>)["Content-Type"] ?? "");
    return envelope({ key: path });
  };
}

describe("the bucket", () => {
  const apiOver = (fetch: Fetch): CloudflareApi => createFetchCloudflareApi(fetch, "token");

  test("is made once", async () => {
    const buckets = ["kept-by-another"];
    const api = apiOver(fakeCloudflare(buckets, new Map()));

    await ensureBucket(api, BUCKET);
    await ensureBucket(api, BUCKET);

    assert.deepEqual(buckets, ["kept-by-another", "kept"]);
  });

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
