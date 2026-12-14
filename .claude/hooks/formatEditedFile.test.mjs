// Run with: node --test ".claude/hooks/*.test.mjs" (needs npm ci in game/ first)
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { after, test } from "node:test";
import assert from "node:assert/strict";

const HOOK = join(import.meta.dirname, "formatEditedFile.mjs");
const GAME_DIR = resolve(import.meta.dirname, "..", "..", "game");
const SCRATCH_IN_GAME = mkdtempSync(join(GAME_DIR, "hook-test-"));
const SCRATCH_OUTSIDE = mkdtempSync(join(tmpdir(), "hook-test-"));

after(() => {
  rmSync(SCRATCH_IN_GAME, { recursive: true, force: true });
  rmSync(SCRATCH_OUTSIDE, { recursive: true, force: true });
});

function runHook(toolName, filePath) {
  const result = spawnSync(process.execPath, [HOOK], {
    input: JSON.stringify({ hook_event_name: "PostToolUse", tool_name: toolName, tool_input: { file_path: filePath } }),
    encoding: "utf8",
  });
  assert.equal(result.status, 0, result.stderr);
  return result.stdout ? JSON.parse(result.stdout).hookSpecificOutput.additionalContext : undefined;
}

function scratchFile(dir, name, content) {
  const filePath = join(dir, name);
  writeFileSync(filePath, content);
  return filePath;
}

test("formats a TypeScript file edited in game/", () => {
  const file = scratchFile(SCRATCH_IN_GAME, "messy.ts", "export const a = {b:1,   c:2}\n");
  assert.equal(runHook("Edit", file), undefined);
  assert.equal(readFileSync(file, "utf8"), "export const a = { b: 1, c: 2 };\n");
});

test("formats a stylesheet written in game/", () => {
  const file = scratchFile(SCRATCH_IN_GAME, "messy.css", "a{color:red}\n");
  runHook("Write", file);
  assert.equal(readFileSync(file, "utf8"), "a {\n  color: red;\n}\n");
});

test("tells Claude about lint errors the fixes can't remove", () => {
  const file = scratchFile(SCRATCH_IN_GAME, "buggy.ts", "export const isMissing = (x: number) => x == NaN;\n");
  assert.match(runHook("Write", file), /use-isnan/);
});

test("reports type-aware lint errors, such as a promise nobody waits for", () => {
  const source = "async function load() {\n  return 1;\n}\nexport function start() {\n  load();\n}\n";
  const file = scratchFile(SCRATCH_IN_GAME, "floating.ts", source);
  assert.match(runHook("Edit", file), /no-floating-promises/);
});

test("leaves a file that doesn't parse yet as it is", () => {
  const halfWritten = "export function f( {\n";
  const file = scratchFile(SCRATCH_IN_GAME, "half.ts", halfWritten);
  runHook("Edit", file);
  assert.equal(readFileSync(file, "utf8"), halfWritten);
});

test("leaves files outside game/ alone", () => {
  const messy = "export const a = {b:1,   c:2}\n";
  const file = scratchFile(SCRATCH_OUTSIDE, "messy.ts", messy);
  assert.equal(runHook("Write", file), undefined);
  assert.equal(readFileSync(file, "utf8"), messy);
});
