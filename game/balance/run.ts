// Starts the simulator (`npm run balance`). The game's own code is written for a bundler, which Node can't run as it is, so it is put into one file first.
// Usage: npm run balance -- --help

import { spawn } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { oneFile } from "../tools/oneFile/oneFile.ts";

const folder = join(import.meta.dirname, "..", "node_modules", ".balance");
const file = join(folder, "program.js");

await mkdir(folder, { recursive: true });
await writeFile(file, await oneFile(join(import.meta.dirname, "program.ts"), "node"));
const program = spawn(process.execPath, [file, ...process.argv.slice(2)], { stdio: "inherit" });
program.on("exit", (code) => {
  process.exitCode = code ?? 1;
});
