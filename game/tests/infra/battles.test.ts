import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { it } from "node:test";
import { promisify } from "node:util";
import { patiently } from "../../infra/r2/patiently.ts";

const run = promisify(execFile);
const game = join(import.meta.dirname, "..", "..");

it("the battles' logs are read as the command is started by hand", async (t) => {
  const folder = mkdtempSync(join(tmpdir(), "battles-"));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  const battle = { battle: { fighters: [], sides: [] }, arms: {} };
  const lines = [{ battle: { startedAt: 1, release: null, gameId: "g", number: 1, mission: "M", sideId: "south", movement: "free", byAdmin: false, window: { width: 1, height: 1 } } }, { at: 0, step: { number: 1, dice: 0, events: [{ type: "battleOpened", battle }] } }];
  writeFileSync(join(folder, "20990101T000000Z-1.jsonl"), lines.map((line) => `${JSON.stringify(line)}\n`).join(""));

  const { stdout } = await run(process.execPath, ["tools/battles/run.ts", "--folder", folder, "--json"], { cwd: game });

  const { battles } = JSON.parse(stdout) as { battles: { mission: string; outcome: string }[] };
  assert.deepEqual(battles.map(({ mission, outcome }) => [mission, outcome]), [["M", "brokenOff"]]);
});

it("Cloudflare is asked again where it was asked too often, a little later each time, and not for ever", async () => {
  const answers = [429, 429, 200];
  const waited: number[] = [];
  const wait = async (ms: number) => void waited.push(ms);

  const answer = await patiently(async () => new Response(null, { status: answers.shift() ?? 500 }), wait)("https://api.example.com", {});
  assert.equal(answer.status, 200);
  assert.equal(waited.length, 2);
  assert.ok((waited[1] ?? 0) > (waited[0] ?? 0));

  assert.equal((await patiently(async () => new Response(null, { status: 429 }), wait)("https://api.example.com", {})).status, 429);
});
