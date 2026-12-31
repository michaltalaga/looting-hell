import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { createFetchCloudflareApi } from "../../infra/cloudflare/cloudflareApi.ts";
import { deleteAfter, ensureBucket, filesAfter } from "../../infra/r2/r2Bucket.ts";
import { fakeCloudflare } from "./fakeCloudflare.ts";

const BUCKET = { accountId: "account", name: "kept" };
const DAY = 24 * 60 * 60;

describe("a bucket", () => {
  test("is made once", async () => {
    const buckets = ["kept-by-another"];
    const api = createFetchCloudflareApi(fakeCloudflare(buckets, new Map()), "token");

    await ensureBucket(api, BUCKET);
    await ensureBucket(api, BUCKET);

    assert.deepEqual(buckets, ["kept-by-another", "kept"]);
  });

  test("lists its files in order, those after one of them alone when asked", async () => {
    const names = ["a", "b", "c", "d", "e"];
    const api = createFetchCloudflareApi(fakeCloudflare([], new Map(names.map((name) => [name, ""]))), "token");

    assert.deepEqual(await filesAfter(api, BUCKET), names);
    assert.deepEqual(await filesAfter(api, BUCKET, "b"), ["c", "d", "e"]);
  });

  test("deletes every file after so many days, and still drops uploads that were never finished", async () => {
    const lifecycles = new Map<string, unknown>();
    const api = createFetchCloudflareApi(fakeCloudflare([], new Map(), lifecycles), "token");

    await deleteAfter(api, BUCKET, 400);

    const { rules } = lifecycles.get("kept") as { rules: Record<string, { condition: { maxAge: number } }>[] };
    assert.equal(rules.find((rule) => rule["deleteObjectsTransition"])?.["deleteObjectsTransition"]?.condition.maxAge, 400 * DAY);
    assert.ok(rules.some((rule) => rule["abortMultipartUploadsTransition"]));
  });
});
