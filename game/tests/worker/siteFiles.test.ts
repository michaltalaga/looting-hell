import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { answerSiteFile, type KeptFiles, type VersionFiles } from "../../worker/files/siteFiles.ts";

const HEADERS = { "Cache-Control": "public, max-age=31536000, immutable", "Access-Control-Allow-Origin": "*" };

/** This version's files, by address; the rules of `_headers` go by the address, so what isn't there gets them too. */
const versionWith = (files: Readonly<Record<string, string>>): VersionFiles => ({
  fetch: async (request) => {
    const content = files[new URL(request.url).pathname];
    return new Response(content ?? null, { status: content === undefined ? 404 : 200, headers: HEADERS });
  },
});

/** The bucket, which notes what it was asked for. */
function bucketWith(files: Readonly<Record<string, string>>): { bucket: KeptFiles; asked: string[] } {
  const asked: string[] = [];
  const bucket: KeptFiles = {
    get: async (path) => {
      asked.push(path);
      const content = files[path];
      return content === undefined ? null : { body: new Blob([content]).stream(), httpEtag: '"1"', httpMetadata: { contentType: "text/javascript" } };
    },
  };
  return { bucket, asked };
}

const get = (path: string) => new Request(`https://game.test${path}`);

describe("the game's files", () => {
  test("come from this version when it has them, with no look into the bucket", async () => {
    const { bucket, asked } = bucketWith({ "assets/camp-new.js": "kept" });

    const answer = await answerSiteFile(get("/assets/camp-new.js"), versionWith({ "/assets/camp-new.js": "new" }), bucket);

    assert.equal(await answer.text(), "new");
    assert.deepEqual(asked, []);
  });

  test("of another version come from the bucket, to run and to keep as this version's do", async () => {
    const { bucket } = bucketWith({ "assets/camp-old.js": "old" });

    const answer = await answerSiteFile(get("/assets/camp-old.js"), versionWith({}), bucket);

    assert.equal(answer.status, 200);
    assert.equal(await answer.text(), "old");
    assert.equal(answer.headers.get("content-type"), "text/javascript");
    assert.equal(answer.headers.get("cache-control"), HEADERS["Cache-Control"]);
    assert.equal(answer.headers.get("access-control-allow-origin"), HEADERS["Access-Control-Allow-Origin"]);
  });

  test("that no version has are not found, and the browser doesn't keep that", async () => {
    const answer = await answerSiteFile(get("/assets/camp-never.js"), versionWith({}), bucketWith({}).bucket);

    assert.equal(answer.status, 404);
    assert.equal(answer.headers.get("cache-control"), "no-store");
  });

  test("that keep their names over versions are never looked for in the bucket", async () => {
    const { bucket, asked } = bucketWith({ "textures/gone.png": "old" });

    const answer = await answerSiteFile(get("/textures/gone.png"), versionWith({}), bucket);

    assert.equal(answer.status, 404);
    assert.deepEqual(asked, []);
  });
});
