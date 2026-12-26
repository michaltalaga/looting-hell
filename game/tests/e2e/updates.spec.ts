import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures.ts";
import { SERVER_STATE } from "./serverState.ts";

/** The bucket of every version's files, as wrangler.jsonc names it; `wrangler dev` has one of its own on this machine. */
const BUCKET = "looting-hell-kept-files";

test.use({ draws3d: false });
// One after the other: each puts a file in the same bucket, and two put there at the same moment now and then fail.
test.describe.configure({ mode: "default" });

/** Puts a script in the bucket, as a deploy does with each of its version's before that goes live. */
function keep(path: string, script: string): void {
  execFileSync("npx", ["wrangler", "r2", "object", "put", `${BUCKET}/${path}`, "--local", "--persist-to", SERVER_STATE, "--pipe", "--content-type", "text/javascript"], { input: script });
}

/** What the open page gets when it loads one of the site's scripts, as the camp does for a mission: what it says, or null when it isn't there. */
function load(page: Page, path: string): Promise<string | null> {
  return page.evaluate((address) => import(address).then((script: { default: string }) => script.default, () => null), `/${path}`);
}

test("a game left open over an update still gets the files of its own version", async ({ page }) => {
  const path = `assets/of-the-version-before-${randomUUID()}.js`;
  keep(path, `export default "still here";`);
  await page.goto("/");
  expect(await load(page, path)).toBe("still here");
});

test("a file that wasn't there yet while an update spread is found once it is", async ({ page, pageErrors }) => {
  const path = `assets/of-the-version-to-come-${randomUUID()}.js`;
  await page.goto("/");
  expect(await load(page, path)).toBeNull();
  keep(path, `export default "here now";`);
  // A page remembers a script it couldn't load, the browser must not.
  await page.reload();
  expect(await load(page, path)).toBe("here now");
  expect(pageErrors.splice(0).every((error) => error.includes("404"))).toBe(true);
});
