// PostToolUse hook: formats each file Claude writes in game/ with Prettier, applies oxlint's safe
// fixes, and tells Claude about any lint errors left, so they are fixed while coding instead of
// failing CI. It never blocks or fails an edit: a file that doesn't parse yet is left as it is.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { isAbsolute, join, relative, resolve } from "node:path";

const GAME_DIR = resolve(import.meta.dirname, "..", "..", "game");
// Run through node, not node_modules/.bin, so the hook works the same on Windows.
const TOOL_SCRIPTS = {
  prettier: join(GAME_DIR, "node_modules", "prettier", "bin", "prettier.cjs"),
  oxlint: join(GAME_DIR, "node_modules", "oxlint", "bin", "oxlint"),
};

function isInsideGame(filePath) {
  const pathFromGame = relative(GAME_DIR, resolve(filePath));
  return pathFromGame !== "" && !pathFromGame.startsWith("..") && !isAbsolute(pathFromGame);
}

function runTool(name, args) {
  return spawnSync(process.execPath, [TOOL_SCRIPTS[name], ...args], { cwd: GAME_DIR, encoding: "utf8" });
}

function formatAndFix(filePath) {
  runTool("prettier", ["--write", "--ignore-unknown", "--log-level", "silent", filePath]);
  const lint = runTool("oxlint", ["--fix", "--no-error-on-unmatched-pattern", filePath]);
  return lint.status === 0 ? "" : lint.stdout.trim();
}

function reportToClaude(lintErrors) {
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PostToolUse",
        additionalContext: `oxlint found errors in the file you just edited. Fix them before committing:\n${lintErrors}`,
      },
    }),
  );
}

async function readStdin() {
  let text = "";
  for await (const chunk of process.stdin) text += chunk;
  return text;
}

const targetPath = JSON.parse(await readStdin()).tool_input?.file_path;
const toolsInstalled = Object.values(TOOL_SCRIPTS).every((script) => existsSync(script));

if (targetPath && toolsInstalled && isInsideGame(targetPath) && existsSync(targetPath)) {
  const lintErrors = formatAndFix(targetPath);
  if (lintErrors) reportToClaude(lintErrors);
}
