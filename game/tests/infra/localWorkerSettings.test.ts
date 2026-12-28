// The Worker's settings for `npm start`, taken from those it is deployed with.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { describe, test } from "node:test";
import { parse } from "jsonc-parser";
import local, { workerSettings } from "../../cloudflare.config.ts";

const deployed = parse(readFileSync(new URL("../../wrangler.jsonc", import.meta.url), "utf8"), [], { allowTrailingComma: true });

describe("the Worker on one's own computer", () => {
  test("runs the deployed Worker's code, under its name, as its games are kept by it", () => {
    assert.equal(local.worker.name, deployed.name);
    assert.ok(existsSync(local.worker.entrypoint));
  });

  test("has all that the deployed Worker is given to work with", () => {
    const given = [deployed.assets.binding, ...deployed.r2_buckets.map(({ binding }: { binding: string }) => binding), ...deployed.durable_objects.bindings.map(({ name }: { name: string }) => name)];

    assert.deepEqual(new Set(Object.keys(local.worker.env)), new Set(given));
  });

  test("isn't started without a setting that nobody hands on to it", () => {
    assert.throws(() => workerSettings({ ...deployed, kv_namespaces: [{ binding: "CACHE", id: "1" }] }));
  });
});
