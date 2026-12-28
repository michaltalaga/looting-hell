import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { join } from "node:path";
import { describe, it } from "node:test";
import { promisify } from "node:util";

const run = promisify(execFile);
const game = join(import.meta.dirname, "..", "..");

describe("the simulator of the economy", () => {
  it("runs as it is started by hand: on threads, with the game's real battles, and answers", async () => {
    const { stdout } = await run(process.execPath, ["balance/run.ts", "--band", "landsknechts", "--fights", "6", "--campaigns", "1", "--missions", "2", "--json"], { cwd: game });
    const { found } = JSON.parse(stdout) as { readonly found: readonly { readonly before: unknown; readonly after: { readonly campaigns: readonly { readonly campaigns: number }[] } }[] };
    assert.equal(found.length, 1);
    assert.equal(found[0]?.before, null);
    assert.equal(found[0]?.after.campaigns[0]?.campaigns, 1);
  });

  it("fails where it is asked for something that isn't there", async () => {
    await assert.rejects(run(process.execPath, ["balance/run.ts", "--band", "nobody"], { cwd: game }));
  });
});
