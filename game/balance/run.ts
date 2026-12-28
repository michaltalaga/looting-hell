// Starts the simulator (`npm run balance`). The game's own code is written for a bundler, which Node can't run as it is, so it is put into one file first.
// Usage: npm run balance -- --help

import { spawn } from "node:child_process";
import { join } from "node:path";
import { build } from "vite";

const game = join(import.meta.dirname, "..");
const outDir = join(game, "node_modules", ".balance");

await build({
  root: game,
  configFile: false,
  logLevel: "error",
  publicDir: false,
  build: { ssr: join(import.meta.dirname, "program.ts"), outDir, emptyOutDir: true, minify: false },
});
const program = spawn(process.execPath, [join(outDir, "program.js"), ...process.argv.slice(2)], { stdio: "inherit" });
program.on("exit", (code) => {
  process.exitCode = code ?? 1;
});
